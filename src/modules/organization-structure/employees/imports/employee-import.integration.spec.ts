import { DataSource } from 'typeorm';
import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import {
  EmployeeImportFile,
  REQUIRED_HEADERS,
  validateImportRow,
} from './employee-import-file';
import { Employee } from '../employee.entity';
import { EmployeeImportService } from './employee-import.service';
import { EmployeeImportWorker } from './employee-import.worker';
import { ImportRow } from './employee-import.types';

// Run against an isolated PostgreSQL only. Never uses the application's .env/database.
const url = process.env.EMPLOYEE_IMPORT_TEST_URL;
const integration = url ? describe : describe.skip;
integration('Employee imports (PostgreSQL integration)', () => {
  let db: DataSource;
  let service: EmployeeImportService;
  let worker: EmployeeImportWorker;
  const companies: string[] = [];

  beforeAll(async () => {
    if (!url || !new URL(url).pathname.startsWith('/chronos_import_test'))
      throw new Error('Use an isolated chronos_import_test database.');
    db = new DataSource({
      type: 'postgres',
      url,
      entities: [resolve(__dirname, '../../../../**/*.entity.ts')],
      migrations: [resolve(__dirname, '../../../../../migrations/*.ts')],
      logging: false,
    });
    await db.initialize();
    await db.runMigrations();
    // Exercise rollback/reapply on this isolated test database as well.
    await db.undoLastMigration();
    await db.runMigrations();
    service = new EmployeeImportService(db, new EmployeeImportFile());
    worker = new EmployeeImportWorker(db);
  }, 60_000);

  afterAll(async () => {
    if (db?.isInitialized) {
      for (const id of companies)
        await db.query('DELETE FROM companies WHERE id = $1', [id]);
      await db.destroy();
    }
  });

  async function tenant(employeeCount = 1, riskClass = 1) {
    const company = randomUUID();
    const user = randomUUID();
    companies.push(company);
    await db.query(
      `INSERT INTO companies(id,nit,name,economic_activity,risk_class,employee_count,city,department)
      VALUES($1::uuid,$1::text,'Test Company','0000',$2,$3,'Test','Test')`,
      [company, riskClass, employeeCount],
    );
    await db.query(
      `INSERT INTO users(id,company_id,email,password,first_name,last_name,role_id)
      VALUES($1::uuid,$2,$1::text || '@example.test','unused','Admin','Import','55c2cd14-fa96-464b-a2c9-d2e193cda5cc')`,
      [user, company],
    );
    return { company, user };
  }
  function row(document: number, extra: Record<string, string> = {}) {
    return {
      first_name: 'María',
      last_name: 'Pérez',
      type_document: 'CC',
      number_document: String(10000000 + document),
      date_birth: '1990-01-15',
      sex: 'female',
      schooling: 'university',
      type_vinculation: 'employee',
      work_center: 'Sede Norte',
      position: 'Analista',
      hire_date: '2025-01-01',
      withdrawal_date: '',
      ...extra,
    };
  }
  function file(rows: Record<string, string>[]) {
    const headers = [...REQUIRED_HEADERS, 'withdrawal_date'];
    return {
      originalname: '../../empleados.csv',
      buffer: Buffer.from(
        headers.join(',') +
          '\n' +
          rows
            .map((record) =>
              headers
                .map((key) => `"${(record[key] ?? '').replace(/"/g, '""')}"`)
                .join(','),
            )
            .join('\n'),
      ),
    };
  }
  async function results(id: string) {
    return db.query<ImportRow[]>(
      'SELECT * FROM employee_import_rows WHERE import_id = $1 ORDER BY row_number',
      [id],
    );
  }

  it('processes partial files, creates scoped dependencies, never updates duplicates and is idempotent', async () => {
    const { company, user } = await tenant();
    const job = await service.start(
      company,
      user,
      file([
        row(1),
        row(1, { first_name: 'Cambio', work_center: 'Solo duplicado' }),
        row(2, { first_name: '', work_center: 'Solo inválido' }),
        row(3, {
          withdrawal_date: '2025-02-01',
          work_center: '  sede   norte  ',
        }),
        row(4, { work_center: 'Sede Sur' }),
      ]),
    );
    expect(job.file_name).toBe('empleados.csv');
    expect(
      await db.query('SELECT id FROM employees WHERE company_id = $1', [
        company,
      ]),
    ).toHaveLength(0);
    await Promise.all([worker.run(job.id), worker.run(job.id)]);
    const detail = await service.detail(company, job.id);
    expect(detail.status).toBe('completed_with_errors');
    expect(detail.progress).toBe(100);
    expect(detail.summary).toMatchObject({
      created_employees: 3,
      active_created: 2,
      inactive_created: 1,
      duplicates: 1,
      invalid: 1,
      work_centers_created: 2,
      positions_created: 2,
    });
    expect((await results(job.id)).map((item) => item.outcome)).toEqual([
      'created',
      'duplicate',
      'invalid',
      'created',
      'created',
    ]);
    expect(
      await db.query('SELECT id FROM work_centers WHERE company_id = $1', [
        company,
      ]),
    ).toHaveLength(2);
    await worker.run(job.id);
    expect((await service.detail(company, job.id)).summary).toEqual(
      detail.summary,
    );
    const duplicate = await service.start(
      company,
      user,
      file([row(1, { first_name: 'Cambio' })]),
    );
    await worker.run(duplicate.id);
    expect(
      (await service.detail(company, duplicate.id)).summary.duplicates,
    ).toBe(1);
    expect(
      (
        await db.query<Array<{ first_name: string }>>(
          'SELECT first_name FROM employees WHERE company_id=$1 AND document_number=$2',
          [company, '10000001'],
        )
      )[0].first_name,
    ).toBe('María');
    expect((await service.report(company, job.id)).toString()).toContain(
      'original_row',
    );
  });

  it.each([
    [1, 1, 10, 7],
    [11, 1, 50, 21],
    [1, 4, 55, 60],
    [51, 1, 55, 60],
  ])(
    'enforces the current category (%i employees, risk %i)',
    async (configured, risk, expected, standards) => {
      const { company, user } = await tenant(configured, risk);
      const job = await service.start(
        company,
        user,
        file(Array.from({ length: 55 }, (_, i) => row(i))),
      );
      await worker.run(job.id);
      const detail = await service.detail(company, job.id);
      expect(detail.standard_count).toBe(standards);
      expect(detail.summary.active_created).toBe(expected);
      expect(detail.summary.rejected_by_limit).toBe(55 - expected);
      const processed = await results(job.id);
      expect(
        processed
          .slice(0, expected)
          .every((item) => item.outcome === 'created'),
      ).toBe(true);
      const inactive = await service.start(
        company,
        user,
        file([row(900, { withdrawal_date: '2025-02-01' })]),
      );
      await worker.run(inactive.id);
      expect(
        (await service.detail(company, inactive.id)).summary.inactive_created,
      ).toBe(1);
    },
  );

  it('serializes simultaneous imports without exceeding the quota or duplicating dependencies', async () => {
    const { company, user } = await tenant();
    const a = await service.start(
      company,
      user,
      file(Array.from({ length: 8 }, (_, i) => row(i))),
    );
    const b = await service.start(
      company,
      user,
      file(Array.from({ length: 8 }, (_, i) => row(i + 5))),
    );
    await Promise.all([worker.run(a.id), worker.run(b.id)]);
    expect(
      await db.query(
        'SELECT id FROM employees WHERE company_id=$1 AND is_active',
        [company],
      ),
    ).toHaveLength(10);
    expect(
      await db.query('SELECT id FROM work_centers WHERE company_id=$1', [
        company,
      ]),
    ).toHaveLength(1);
    expect(
      await db.query(
        'SELECT p.id FROM positions p JOIN work_centers c ON c.id=p.work_center_id WHERE c.company_id=$1',
        [company],
      ),
    ).toHaveLength(1);
    const summaries = [
      (await service.detail(company, a.id)).summary,
      (await service.detail(company, b.id)).summary,
    ];
    expect(summaries.reduce((sum, x) => sum + x.duplicates, 0)).toBeGreaterThan(
      0,
    );
  });

  it('rolls back dependencies if employee creation fails and never leaks imports across tenants', async () => {
    const a = await tenant();
    const b = await tenant();
    await db.query(
      `CREATE FUNCTION test_import_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.document_number = '10000999' THEN RAISE EXCEPTION 'injected failure'; END IF; RETURN NEW; END $$`,
    );
    await db.query(
      `CREATE TRIGGER test_import_failure BEFORE INSERT ON employees FOR EACH ROW EXECUTE FUNCTION test_import_failure()`,
    );
    try {
      const job = await service.start(
        a.company,
        a.user,
        file([row(999, { work_center: 'Rollback', position: 'Rollback' })]),
      );
      await worker.run(job.id);
      expect(
        (await service.detail(a.company, job.id)).summary.technical_errors,
      ).toBe(1);
      expect(
        await db.query('SELECT id FROM work_centers WHERE company_id=$1', [
          a.company,
        ]),
      ).toHaveLength(0);
      await expect(service.detail(b.company, job.id)).rejects.toThrow();
      await expect(service.report(b.company, job.id)).rejects.toThrow();
      expect(await service.list(b.company)).toEqual([]);
      expect(await service.notifications(a.company, a.user)).toHaveLength(1);
      expect(await service.notifications(a.company, b.user)).toHaveLength(0);
      await service.readNotification(a.company, a.user, job.id);
      expect(await service.notifications(a.company, a.user)).toHaveLength(0);
    } finally {
      await db.query('DROP TRIGGER test_import_failure ON employees');
      await db.query('DROP FUNCTION test_import_failure()');
    }
  });

  it('reserves a document for its first appearance even when that row is invalid', async () => {
    const { company, user } = await tenant();
    const job = await service.start(
      company,
      user,
      file([row(1, { first_name: '' }), row(1), row(2)]),
    );
    await worker.run(job.id);
    expect((await results(job.id)).map((item) => item.outcome)).toEqual([
      'invalid',
      'duplicate',
      'created',
    ]);
    const next = await service.start(company, user, file([row(3)]));
    await worker.run(next.id);
    expect((await service.detail(company, next.id)).summary).toMatchObject({
      work_centers_created: 0,
      positions_created: 0,
      existing_work_centers_used: 1,
      existing_positions_used: 1,
    });
  });

  it('reports the failing dependency and rolls back a new center if its position fails', async () => {
    const { company, user } = await tenant();
    await db.query(
      `CREATE FUNCTION test_position_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.name = 'Cargo fallido' THEN RAISE EXCEPTION 'injected failure'; END IF; RETURN NEW; END $$`,
    );
    await db.query(
      `CREATE TRIGGER test_position_failure BEFORE INSERT ON positions FOR EACH ROW EXECUTE FUNCTION test_position_failure()`,
    );
    try {
      const job = await service.start(
        company,
        user,
        file([
          row(1, {
            work_center: 'Centro a revertir',
            position: 'Cargo fallido',
          }),
          row(2),
        ]),
      );
      await worker.run(job.id);
      const processed = await results(job.id);
      expect(processed[0].outcome).toBe('technical_error');
      expect(processed[0].reason).toContain('cargo');
      expect(processed[1].outcome).toBe('created');
      expect(
        await db.query(
          'SELECT id FROM work_centers WHERE company_id=$1 AND name=$2',
          [company, 'Centro a revertir'],
        ),
      ).toHaveLength(0);
    } finally {
      await db.query('DROP TRIGGER test_position_failure ON positions');
      await db.query('DROP FUNCTION test_position_failure()');
    }
  });

  it('protects the final slot from simultaneous manual employee writes', async () => {
    const { company, user } = await tenant();
    const job = await service.start(
      company,
      user,
      file(Array.from({ length: 9 }, (_, i) => row(i))),
    );
    await worker.run(job.id);
    const [dependency] = await results(job.id);
    const writes = [101, 102].map((document) =>
      db.manager.insert(Employee, {
        ...validateImportRow(row(document)).employee,
        id: randomUUID(),
        workCenterId: dependency.work_center_id!,
        positionId: dependency.position_id!,
      }),
    );
    const outcomes = await Promise.allSettled(writes);
    expect(
      outcomes.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    expect(
      await db.query(
        'SELECT id FROM employees WHERE company_id=$1 AND is_active',
        [company],
      ),
    ).toHaveLength(10);
  });

  it('finishes and notifies failed jobs, then removes expired import data', async () => {
    const { company, user } = await tenant();
    const job = await service.start(company, user, file([row(1)]));
    await db.query(
      `UPDATE employee_imports SET status='processing',execution_attempts=5 WHERE id=$1`,
      [job.id],
    );
    await worker.run(job.id);
    expect((await service.detail(company, job.id)).status).toBe('failed');
    expect(
      (await service.detail(company, job.id)).summary.technical_errors,
    ).toBe(1);
    expect(await service.notifications(company, user)).toHaveLength(1);
    await db.query(
      `UPDATE employee_imports SET expires_at=now()-interval '1 day' WHERE id=$1`,
      [job.id],
    );
    await expect(service.report(company, job.id)).rejects.toThrow();
    await worker.tick();
    expect(await results(job.id)).toEqual([]);
  });
});
