import {
  BadRequestException,
  Injectable,
  NotFoundException,
  HttpException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { createHash, randomUUID } from 'node:crypto';
import {
  EmployeeImportFile,
  normalizedImportName,
  OPTIONAL_HEADERS,
  REQUIRED_HEADERS,
  reportCsv,
  validateImportRow,
} from './employee-import-file';
import {
  ImportDetail,
  ImportJob,
  ImportRow,
  ImportSummary,
} from './employee-import.types';

export const IMPORT_PERMISSION = 'import:employees:own-company';
export const SUMMARY_SQL = `SELECT
  count(*) FILTER (WHERE outcome <> 'pending')::int AS processed_rows,
  count(*) FILTER (WHERE outcome = 'created')::int AS created_employees,
  count(*) FILTER (WHERE outcome = 'created' AND is_active)::int AS active_created,
  count(*) FILTER (WHERE outcome = 'created' AND NOT is_active)::int AS inactive_created,
  count(*) FILTER (WHERE outcome = 'duplicate')::int AS duplicates,
  count(*) FILTER (WHERE outcome = 'invalid')::int AS invalid,
  count(*) FILTER (WHERE outcome = 'limit')::int AS rejected_by_limit,
  count(*) FILTER (WHERE outcome = 'technical_error')::int AS technical_errors,
  count(DISTINCT work_center_id) FILTER (WHERE work_center_action = 'created')::int AS work_centers_created,
  count(DISTINCT work_center_id) FILTER (WHERE work_center_action = 'reused'
    AND work_center_id NOT IN (SELECT work_center_id FROM employee_import_rows WHERE import_id = $1 AND work_center_action = 'created'))::int AS existing_work_centers_used,
  count(DISTINCT position_id) FILTER (WHERE position_action = 'created')::int AS positions_created,
  count(DISTINCT position_id) FILTER (WHERE position_action = 'reused'
    AND position_id NOT IN (SELECT position_id FROM employee_import_rows WHERE import_id = $1 AND position_action = 'created'))::int AS existing_positions_used
  FROM employee_import_rows WHERE import_id = $1`;

export function capacityFor(company: {
  employee_count: number;
  risk_class: number;
}) {
  if (company.risk_class >= 4 || company.employee_count > 50)
    return { standard_count: 60, active_limit: null as number | null };
  if (company.employee_count > 10)
    return { standard_count: 21, active_limit: 50 };
  return { standard_count: 7, active_limit: 10 };
}

@Injectable()
export class EmployeeImportService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly files: EmployeeImportFile,
  ) {}

  async capacity(
    companyId: string,
    manager: EntityManager = this.dataSource.manager,
  ) {
    const [company] = await manager.query<
      Array<{ employee_count: number; risk_class: number }>
    >(
      'SELECT employee_count, risk_class FROM companies WHERE id = $1 AND deleted_at IS NULL',
      [companyId],
    );
    if (!company) throw new NotFoundException('Empresa no encontrada.');
    const [count] = await manager.query<Array<{ count: number }>>(
      'SELECT count(*)::int AS count FROM employees WHERE company_id = $1 AND is_active AND deleted_at IS NULL',
      [companyId],
    );
    const category = capacityFor(company);
    return {
      ...category,
      current_active_employees: count.count,
      available_slots:
        category.active_limit === null
          ? null
          : Math.max(0, category.active_limit - count.count),
    };
  }

  async validate(file: { originalname: string; buffer: Buffer }) {
    const rows = await this.files.parse(file.originalname, file.buffer);
    return {
      file_name: this.safeName(file.originalname),
      total_rows: rows.length,
    };
  }

  async start(
    companyId: string,
    userId: string,
    file: { originalname: string; buffer: Buffer },
  ): Promise<ImportDetail> {
    const input = await this.files.parse(file.originalname, file.buffer);
    const seen = new Set<string>();
    const rows = input.map((row) => {
      const type = row.original.type_document.trim();
      const document = normalizedImportName(row.original.number_document);
      const key =
        type && document
          ? createHash('sha256').update(`${type}:${document}`).digest('hex')
          : null;
      const duplicate = key !== null && seen.has(key);
      if (key) seen.add(key);
      const validation = validateImportRow(row.original);
      return {
        ...row,
        document_key: key,
        outcome: duplicate
          ? 'duplicate'
          : validation.errors.length
            ? 'invalid'
            : 'pending',
        reason: duplicate
          ? 'Documento repetido en el archivo; se conserva la primera aparición.'
          : validation.errors.join(' ') || null,
        is_active: validation.employee?.isActive ?? null,
      };
    });
    const id = randomUUID();
    await this.dataSource
      .transaction(async (manager) => {
        const capacity = await this.capacity(companyId, manager);
        const [user] = await manager.query<Array<{ name: string }>>(
          `SELECT concat(first_name, ' ', last_name) AS name FROM users WHERE id = $1 AND company_id = $2 AND is_active AND deleted_at IS NULL`,
          [userId, companyId],
        );
        if (!user) throw new NotFoundException('Usuario no encontrado.');
        const days = this.retentionDays();
        await manager.query(
          `INSERT INTO employee_imports(id,company_id,initiated_by,initiated_by_name,file_name,total_rows,standard_count,active_limit,expires_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,now() + make_interval(days => $9))`,
          [
            id,
            companyId,
            userId,
            user.name,
            this.safeName(file.originalname),
            rows.length,
            capacity.standard_count,
            capacity.active_limit,
            days,
          ],
        );
        await manager.query(
          `INSERT INTO employee_import_rows(import_id,row_number,original,document_key,outcome,reason,is_active)
        SELECT $1,x.row_number,x.original,x.document_key,x.outcome,x.reason,x.is_active
        FROM jsonb_to_recordset($2::jsonb) AS x(row_number integer,original jsonb,document_key text,outcome text,reason text,is_active boolean)`,
          [id, JSON.stringify(rows)],
        );
      })
      .catch((error: unknown) => {
        if (error instanceof HttpException) throw error;
        throw new ServiceUnavailableException(
          'No fue posible registrar la importación. Vuelve a intentarlo.',
        );
      });
    return this.detail(companyId, id);
  }

  async list(companyId: string) {
    const jobs = await this.dataSource.query<ImportJob[]>(
      `SELECT * FROM employee_imports WHERE company_id = $1 AND expires_at > now() ORDER BY created_at DESC LIMIT 100`,
      [companyId],
    );
    return Promise.all(jobs.map((job) => this.withSummary(job)));
  }

  async detail(companyId: string, id: string): Promise<ImportDetail> {
    const [job] = await this.dataSource.query<ImportJob[]>(
      `SELECT * FROM employee_imports WHERE id = $1 AND company_id = $2 AND expires_at > now()`,
      [id, companyId],
    );
    if (!job)
      throw new NotFoundException('Importación no encontrada o vencida.');
    return this.withSummary(job);
  }

  async notifications(companyId: string, userId: string) {
    return this.dataSource.query<ImportJob[]>(
      `SELECT * FROM employee_imports WHERE company_id = $1 AND initiated_by = $2
      AND finished_at IS NOT NULL AND notification_read_at IS NULL AND expires_at > now() ORDER BY finished_at DESC LIMIT 100`,
      [companyId, userId],
    );
  }

  async readNotification(companyId: string, userId: string, id: string) {
    await this.detail(companyId, id);
    await this.dataSource.query(
      `UPDATE employee_imports SET notification_read_at = now() WHERE id = $1 AND company_id = $2 AND initiated_by = $3`,
      [id, companyId, userId],
    );
    return { read: true };
  }

  async report(companyId: string, id: string): Promise<Buffer> {
    const job = await this.detail(companyId, id);
    if (!job.finished_at)
      throw new BadRequestException(
        'El reporte estará disponible al finalizar la importación.',
      );
    const rows = await this.dataSource.query<ImportRow[]>(
      'SELECT * FROM employee_import_rows WHERE import_id = $1 ORDER BY row_number',
      [id],
    );
    const originals = [
      ...new Set([
        ...REQUIRED_HEADERS,
        ...OPTIONAL_HEADERS,
        ...rows.flatMap((row) => Object.keys(row.original)),
      ]),
    ];
    return reportCsv(
      [
        'original_row',
        'employee_name',
        'active_status',
        'result',
        'reason',
        'work_center_action',
        'position_action',
        ...originals,
      ],
      rows.map((row) => [
        row.row_number,
        `${row.original.first_name} ${row.original.last_name}`,
        row.is_active === null ? '' : row.is_active ? 'active' : 'inactive',
        row.outcome,
        row.reason,
        row.work_center_action,
        row.position_action,
        ...originals.map((key) => row.original[key] ?? ''),
      ]),
    );
  }

  private async withSummary(job: ImportJob): Promise<ImportDetail> {
    const [summary] = await this.dataSource.query<ImportSummary[]>(
      SUMMARY_SQL,
      [job.id],
    );
    return {
      ...job,
      summary,
      progress: job.total_rows
        ? Math.floor((summary.processed_rows * 100) / job.total_rows)
        : 0,
    };
  }

  private safeName(name: string): string {
    return (
      name
        .split(/[\\/]/)
        .pop()!
        .normalize('NFC')
        .replace(/[\p{Cc}"<>]/gu, '_')
        .slice(0, 200) || 'empleados.csv'
    );
  }

  private retentionDays(): number {
    const days = Number(process.env.EMPLOYEE_IMPORT_RETENTION_DAYS ?? 30);
    return Number.isInteger(days) && days >= 1 && days <= 3650 ? days : 30;
  }
}
