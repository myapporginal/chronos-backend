import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { DataSource, EntityManager, QueryRunner } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { Employee } from '../employee.entity';
import { validateImportRow } from './employee-import-file';
import { ImportJob, ImportRow, RowOutcome } from './employee-import.types';
import { capacityFor } from './employee-import.service';

type DbError = { code?: string; constraint?: string };

class ImportStepError extends Error {
  constructor(
    readonly reason: string,
    readonly dbError: DbError,
  ) {
    super(reason);
  }
}

@Injectable()
export class EmployeeImportWorker
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(EmployeeImportWorker.name);
  private timer?: NodeJS.Timeout;
  private running?: Promise<void>;
  private stopping = false;
  private lastCleanup = 0;

  constructor(private readonly dataSource: DataSource) {}

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => this.wake(), 2000);
    this.timer.unref();
    this.wake();
  }

  async onModuleDestroy(): Promise<void> {
    this.stopping = true;
    if (this.timer) clearInterval(this.timer);
    await this.running;
  }

  private wake(): void {
    if (this.running || this.stopping) return;
    this.running = this.tick()
      .catch(() => {
        // Never log SQL errors/parameters: imports contain personal data.
        this.logger.warn(
          'No fue posible ejecutar la cola de importaciones; se reintentará.',
        );
      })
      .finally(() => {
        this.running = undefined;
      });
  }

  async tick(): Promise<void> {
    if (Date.now() - this.lastCleanup > 3_600_000) {
      await this.dataSource.query(
        `DELETE FROM employee_imports WHERE expires_at < now() AND status NOT IN ('queued','processing')`,
      );
      this.lastCleanup = Date.now();
    }
    const candidates = await this.dataSource.query<
      Array<{ id: string }>
    >(`SELECT id FROM employee_imports
      WHERE status IN ('queued','processing') ORDER BY created_at LIMIT 20`);
    for (const { id } of candidates) {
      if (this.stopping) break;
      await this.run(id);
    }
  }

  async run(id: string): Promise<void> {
    const runner = this.dataSource.createQueryRunner();
    await runner.connect();
    let locked = false;
    try {
      // The session lock survives per-row commits and is released if the worker dies.
      const [lock] = await runner.manager.query<Array<{ locked: boolean }>>(
        'SELECT pg_try_advisory_lock(6741,hashtext($1)) AS locked',
        [id],
      );
      locked = lock.locked;
      if (!locked) return;
      const [job] = await runner.manager.query<ImportJob[]>(
        `SELECT * FROM employee_imports WHERE id = $1 AND status IN ('queued','processing')`,
        [id],
      );
      if (!job) return;
      if (job.execution_attempts >= 5) {
        await runner.startTransaction();
        await runner.query(
          `UPDATE employee_import_rows SET outcome = 'technical_error',reason = 'El trabajo agotó sus reintentos técnicos. Vuelve a importar las filas rechazadas.' WHERE import_id = $1 AND outcome = 'pending'`,
          [id],
        );
        await runner.query(
          `UPDATE employee_imports SET status = 'failed',finished_at = now(),failure_reason = 'El proceso falló después de varios intentos. Los empleados ya creados se conservaron; consulta el reporte antes de reintentar.' WHERE id = $1`,
          [id],
        );
        await runner.commitTransaction();
        return;
      }
      await runner.query(
        `UPDATE employee_imports SET status = 'processing', started_at = coalesce(started_at,now()), execution_attempts = execution_attempts + 1 WHERE id = $1`,
        [id],
      );
      const rows = await runner.manager.query<ImportRow[]>(
        `SELECT * FROM employee_import_rows WHERE import_id = $1 AND outcome = 'pending' ORDER BY row_number`,
        [id],
      );
      for (const row of rows) {
        if (this.stopping) return;
        await this.processWithRetry(runner, job, row);
        await new Promise<void>((resolve) => setImmediate(resolve));
      }
      await runner.query(
        `UPDATE employee_imports SET status = CASE
        WHEN EXISTS(SELECT 1 FROM employee_import_rows WHERE import_id = $1 AND outcome <> 'created') THEN 'completed_with_errors' ELSE 'completed' END,
        finished_at = now() WHERE id = $1`,
        [id],
      );
    } catch {
      if (runner.isTransactionActive) await runner.rollbackTransaction();
      // Connection failures leave 'processing' recoverable. A later tick resumes only pending rows.
      this.logger.warn(
        `Importación ${id}: ejecución interrumpida; se reanudará desde la última fila confirmada.`,
      );
      throw new Error('Ejecución de importación interrumpida.');
    } finally {
      if (locked) {
        try {
          await runner.query('SELECT pg_advisory_unlock(6741,hashtext($1))', [
            id,
          ]);
        } catch {
          /* A closed session already released its advisory lock. */
        }
      }
      await runner.release();
    }
  }

  private async processWithRetry(
    runner: QueryRunner,
    job: ImportJob,
    row: ImportRow,
  ): Promise<void> {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await runner.startTransaction();
        await this.processRow(runner.manager, job, row);
        await runner.commitTransaction();
        return;
      } catch (error) {
        if (runner.isTransactionActive) await runner.rollbackTransaction();
        const dbError =
          error instanceof ImportStepError ? error.dbError : (error as DbError);
        const outcome =
          dbError.constraint === 'employee_active_limit'
            ? 'limit'
            : dbError.constraint === 'uq_employees_company_document'
              ? 'duplicate'
              : null;
        if (outcome) {
          await this.reject(
            runner.manager,
            row,
            outcome,
            outcome === 'limit'
              ? 'La categoría actual no dispone de cupos para empleados activos.'
              : 'El documento ya existe en la empresa.',
          );
          return;
        }
        if (attempt < 2) continue;
        // If this write also fails, the job remains resumable instead of losing the row.
        await this.reject(
          runner.manager,
          row,
          'technical_error',
          error instanceof ImportStepError
            ? error.reason
            : 'No fue posible procesar la fila. Vuelve a intentarlo en una nueva importación.',
        );
      }
    }
  }

  private async processRow(
    manager: EntityManager,
    job: ImportJob,
    row: ImportRow,
  ): Promise<void> {
    const [current] = await manager.query<ImportRow[]>(
      'SELECT * FROM employee_import_rows WHERE import_id = $1 AND row_number = $2 FOR UPDATE',
      [job.id, row.row_number],
    );
    if (!current || current.outcome !== 'pending') return;
    // Every employee write, including manual creation, takes this same company lock in the DB trigger.
    const [company] = await manager.query<
      Array<{
        employee_count: number;
        risk_class: number;
        is_active: boolean;
        deleted_at: Date | null;
      }>
    >(
      'SELECT employee_count,risk_class,is_active,deleted_at FROM companies WHERE id = $1 FOR UPDATE',
      [job.company_id],
    );
    if (!company || !company.is_active || company.deleted_at) {
      await this.reject(
        manager,
        row,
        'technical_error',
        'La empresa no está disponible para importar empleados.',
      );
      return;
    }
    const validation = validateImportRow(row.original);
    if (!validation.employee) {
      await this.reject(manager, row, 'invalid', validation.errors.join(' '));
      return;
    }
    const existing = await manager.query<Array<{ id: string }>>(
      `SELECT id FROM employees WHERE company_id = $1
      AND document_type = $2 AND chronos_normalize_name(document_number) = chronos_normalize_name($3)`,
      [
        job.company_id,
        validation.employee.documentType,
        validation.employee.documentNumber,
      ],
    );
    if (existing.length) {
      await this.reject(
        manager,
        row,
        'duplicate',
        'El documento ya existe en la empresa; sus datos no fueron modificados.',
      );
      return;
    }
    const { active_limit } = capacityFor(company);
    if (validation.employee.isActive && active_limit !== null) {
      const [count] = await manager.query<Array<{ count: number }>>(
        'SELECT count(*)::int AS count FROM employees WHERE company_id = $1 AND is_active AND deleted_at IS NULL',
        [job.company_id],
      );
      if (count.count >= active_limit) {
        await this.reject(
          manager,
          row,
          'limit',
          `Se alcanzó el límite de ${active_limit} empleados activos de la categoría actual.`,
        );
        return;
      }
    }
    const center = await this.step(
      'No fue posible resolver o crear el centro de trabajo. Revisa su nombre y vuelve a importar la fila.',
      () =>
        this.resolveCenter(
          manager,
          job.company_id,
          row.original.work_center.trim(),
        ),
    );
    const position = await this.step(
      'No fue posible resolver o crear el cargo. Revisa su nombre y vuelve a importar la fila.',
      () =>
        this.resolvePosition(manager, center.id, row.original.position.trim()),
    );
    const employee = manager.create(Employee, {
      ...validation.employee,
      id: randomUUID(),
      workCenterId: center.id,
      positionId: position.id,
    });
    await this.step(
      'No fue posible crear el empleado. Ningún centro o cargo exclusivo de esta fila fue conservado. Vuelve a importar la fila.',
      () => manager.insert(Employee, employee),
    );
    await manager.query(
      `UPDATE employee_import_rows SET outcome = 'created', reason = NULL, employee_id = $3, is_active = $4,
      work_center_id = $5,work_center_action = $6,position_id = $7,position_action = $8 WHERE import_id = $1 AND row_number = $2`,
      [
        job.id,
        row.row_number,
        employee.id,
        employee.isActive,
        center.id,
        center.action,
        position.id,
        position.action,
      ],
    );
  }

  private async resolveCenter(
    manager: EntityManager,
    companyId: string,
    name: string,
  ) {
    const created = await manager.query<Array<{ id: string }>>(
      `INSERT INTO work_centers(id,company_id,name) VALUES($1,$2,$3)
      ON CONFLICT (company_id,chronos_normalize_name(name)) WHERE deleted_at IS NULL DO NOTHING RETURNING id`,
      [randomUUID(), companyId, name],
    );
    if (created[0]) return { id: created[0].id, action: 'created' };
    const [existing] = await manager.query<Array<{ id: string }>>(
      `SELECT id FROM work_centers WHERE company_id = $1 AND chronos_normalize_name(name) = chronos_normalize_name($2) AND deleted_at IS NULL`,
      [companyId, name],
    );
    if (!existing) throw new Error('No se pudo resolver el centro.');
    return { id: existing.id, action: 'reused' };
  }

  private async step<T>(reason: string, action: () => Promise<T>): Promise<T> {
    try {
      return await action();
    } catch (error) {
      throw new ImportStepError(reason, error as DbError);
    }
  }

  private async resolvePosition(
    manager: EntityManager,
    centerId: string,
    name: string,
  ) {
    const created = await manager.query<Array<{ id: string }>>(
      `INSERT INTO positions(id,work_center_id,name) VALUES($1,$2,$3)
      ON CONFLICT (work_center_id,chronos_normalize_name(name)) WHERE deleted_at IS NULL DO NOTHING RETURNING id`,
      [randomUUID(), centerId, name],
    );
    if (created[0]) return { id: created[0].id, action: 'created' };
    const [existing] = await manager.query<Array<{ id: string }>>(
      `SELECT id FROM positions WHERE work_center_id = $1 AND chronos_normalize_name(name) = chronos_normalize_name($2) AND deleted_at IS NULL`,
      [centerId, name],
    );
    if (!existing) throw new Error('No se pudo resolver el cargo.');
    return { id: existing.id, action: 'reused' };
  }

  private async reject(
    manager: EntityManager,
    row: ImportRow,
    outcome: RowOutcome,
    reason: string,
  ): Promise<void> {
    await manager.query(
      `UPDATE employee_import_rows SET outcome = $3, reason = $4 WHERE import_id = $1 AND row_number = $2 AND outcome = 'pending'`,
      [row.import_id, row.row_number, outcome, reason],
    );
  }
}
