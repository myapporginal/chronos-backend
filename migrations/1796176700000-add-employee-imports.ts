import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEmployeeImports1796176700000 implements MigrationInterface {
  name = 'AddEmployeeImports1796176700000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`CREATE FUNCTION chronos_normalize_name(value text) RETURNS text
      LANGUAGE sql IMMUTABLE STRICT AS $$ SELECT lower(btrim(regexp_replace(value, '[[:space:]]+', ' ', 'g'))) $$`);
    await runner.query(`DO $$ BEGIN
      IF EXISTS(SELECT 1 FROM work_centers WHERE deleted_at IS NULL GROUP BY company_id,chronos_normalize_name(name) HAVING count(*) > 1)
        OR EXISTS(SELECT 1 FROM positions WHERE deleted_at IS NULL GROUP BY work_center_id,chronos_normalize_name(name) HAVING count(*) > 1)
        OR EXISTS(SELECT 1 FROM employees e JOIN work_centers w ON w.id=e.work_center_id GROUP BY w.company_id,e.document_type,chronos_normalize_name(e.document_number) HAVING count(*) > 1)
      THEN RAISE EXCEPTION 'Existen empleados, centros o cargos duplicados tras normalización. Resuelve los duplicados antes de aplicar esta migración; no se modificaron registros.'; END IF;
    END $$`);
    // Existing duplicates must be resolved explicitly; never merge or delete business data here.
    await runner.query(`CREATE UNIQUE INDEX uq_work_centers_company_name ON work_centers
      (company_id, chronos_normalize_name(name)) WHERE deleted_at IS NULL`);
    await runner.query(`CREATE UNIQUE INDEX uq_positions_center_name ON positions
      (work_center_id, chronos_normalize_name(name)) WHERE deleted_at IS NULL`);
    await runner.query(
      `ALTER TABLE employees ADD COLUMN company_id uuid REFERENCES companies(id) ON DELETE CASCADE`,
    );
    await runner.query(
      `UPDATE employees e SET company_id = wc.company_id FROM work_centers wc WHERE wc.id = e.work_center_id`,
    );
    await runner.query(
      `ALTER TABLE employees ALTER COLUMN company_id SET NOT NULL`,
    );
    await runner.query(`CREATE UNIQUE INDEX uq_employees_company_document ON employees
      (company_id, document_type, chronos_normalize_name(document_number))`);
    await runner.query(
      `CREATE INDEX idx_employees_company_active ON employees(company_id) WHERE is_active = true AND deleted_at IS NULL`,
    );
    await runner.query(`CREATE FUNCTION chronos_guard_employee_write() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE owner uuid; configured_count integer; risk smallint; active_limit integer; current_count integer;
      BEGIN
        SELECT company_id INTO owner FROM work_centers WHERE id = NEW.work_center_id AND deleted_at IS NULL;
        IF owner IS NULL THEN RAISE EXCEPTION 'Centro de trabajo inválido' USING ERRCODE = '23514', CONSTRAINT = 'employee_center_tenant'; END IF;
        NEW.company_id := owner;
        SELECT employee_count, risk_class INTO configured_count, risk FROM companies WHERE id = owner FOR UPDATE;
        IF NEW.position_id IS NOT NULL AND NOT EXISTS (
          SELECT 1 FROM positions WHERE id = NEW.position_id AND work_center_id = NEW.work_center_id AND deleted_at IS NULL
        ) THEN RAISE EXCEPTION 'El cargo no pertenece al centro de trabajo' USING ERRCODE = '23514', CONSTRAINT = 'employee_position_center'; END IF;
        active_limit := CASE WHEN risk >= 4 OR configured_count > 50 THEN NULL WHEN configured_count > 10 THEN 50 ELSE 10 END;
        IF NEW.is_active AND NEW.deleted_at IS NULL AND active_limit IS NOT NULL THEN
          SELECT count(*) INTO current_count FROM employees WHERE company_id = owner AND is_active = true AND deleted_at IS NULL AND id <> NEW.id;
          IF current_count >= active_limit THEN
            IF TG_OP = 'INSERT' THEN
              RAISE EXCEPTION 'Límite de empleados activos alcanzado' USING ERRCODE = '23514', CONSTRAINT = 'employee_active_limit';
            ELSIF NOT OLD.is_active OR OLD.deleted_at IS NOT NULL OR OLD.company_id <> owner THEN
              RAISE EXCEPTION 'Límite de empleados activos alcanzado' USING ERRCODE = '23514', CONSTRAINT = 'employee_active_limit';
            END IF;
          END IF;
        END IF;
        RETURN NEW;
      END $$`);
    await runner.query(
      `CREATE TRIGGER trg_employee_write BEFORE INSERT OR UPDATE ON employees FOR EACH ROW EXECUTE FUNCTION chronos_guard_employee_write()`,
    );
    await runner.query(`CREATE TABLE employee_imports (
      id uuid PRIMARY KEY, company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      initiated_by uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      initiated_by_name varchar(201) NOT NULL, file_name varchar(200) NOT NULL,
      status varchar(30) NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','processing','completed','completed_with_errors','failed')),
      total_rows integer NOT NULL, standard_count integer NOT NULL, active_limit integer,
      created_at timestamptz NOT NULL DEFAULT now(), started_at timestamptz, finished_at timestamptz,
      expires_at timestamptz NOT NULL, notification_read_at timestamptz, failure_reason text,
      execution_attempts integer NOT NULL DEFAULT 0
    )`);
    await runner.query(
      `CREATE INDEX idx_employee_imports_company ON employee_imports(company_id, created_at DESC)`,
    );
    await runner.query(
      `CREATE INDEX idx_employee_imports_pending ON employee_imports(created_at) WHERE status IN ('queued','processing')`,
    );
    await runner.query(`CREATE TABLE employee_import_rows (
      import_id uuid NOT NULL REFERENCES employee_imports(id) ON DELETE CASCADE, row_number integer NOT NULL,
      original jsonb NOT NULL, document_key varchar(100),
      outcome varchar(20) NOT NULL DEFAULT 'pending' CHECK(outcome IN ('pending','created','duplicate','invalid','limit','technical_error')),
      reason text, employee_id uuid REFERENCES employees(id) ON DELETE SET NULL,
      is_active boolean, work_center_id uuid, work_center_action varchar(10), position_id uuid, position_action varchar(10),
      PRIMARY KEY (import_id,row_number)
    )`);
    await runner.query(`INSERT INTO permissions(id,name,description,is_active) VALUES
      ('c38f718c-b146-4bad-a6b4-41fcb2cb9001','import:employees:own-company','Importar empleados de la empresa',true) ON CONFLICT (name) DO NOTHING`);
    await runner.query(`INSERT INTO roles_permissions(id,role_id,permission_id,enabled)
      SELECT 'c38f718c-b146-4bad-a6b4-41fcb2cb9002','55c2cd14-fa96-464b-a2c9-d2e193cda5cc','c38f718c-b146-4bad-a6b4-41fcb2cb9001',true
      WHERE NOT EXISTS(SELECT 1 FROM roles_permissions WHERE role_id = '55c2cd14-fa96-464b-a2c9-d2e193cda5cc' AND permission_id = 'c38f718c-b146-4bad-a6b4-41fcb2cb9001')`);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(
      `DELETE FROM roles_permissions WHERE permission_id = 'c38f718c-b146-4bad-a6b4-41fcb2cb9001'`,
    );
    await runner.query(
      `DELETE FROM permissions WHERE id = 'c38f718c-b146-4bad-a6b4-41fcb2cb9001'`,
    );
    await runner.query(`DROP TABLE employee_import_rows`);
    await runner.query(`DROP TABLE employee_imports`);
    await runner.query(`DROP TRIGGER trg_employee_write ON employees`);
    await runner.query(`DROP FUNCTION chronos_guard_employee_write()`);
    await runner.query(`DROP INDEX uq_employees_company_document`);
    await runner.query(`ALTER TABLE employees DROP COLUMN company_id`);
    await runner.query(`DROP INDEX uq_positions_center_name`);
    await runner.query(`DROP INDEX uq_work_centers_company_name`);
    await runner.query(`DROP FUNCTION chronos_normalize_name(text)`);
  }
}
