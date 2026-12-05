import { MigrationInterface, QueryRunner } from 'typeorm';

const VIEW_EVENTS_PERMISSION = '6da7d310-5636-4974-844e-3caa904f1501';
const SAVE_EVENTS_PERMISSION = '6da7d310-5636-4974-844e-3caa904f1502';
const COMPANY_ADMIN_ROLE = '55c2cd14-fa96-464b-a2c9-d2e193cda5cc';

export class AddWorkEventReporting1796170700000 implements MigrationInterface {
  name = 'AddWorkEventReporting1796170700000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."evidence_links_target_type_enum" ADD VALUE IF NOT EXISTS 'work_event_report'`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."legal_calendar_versions_holiday_policy_enum" AS ENUM('colombia_law_51_1983')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."work_events_type_enum" AS ENUM('incident', 'work_accident', 'occupational_disease')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."work_events_accident_severity_enum" AS ENUM('non_serious', 'serious', 'fatal')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."work_event_reports_recipient_enum" AS ENUM('arl', 'eps', 'territorial_office')`,
    );

    await queryRunner.query(`
      CREATE TABLE "legal_calendar_versions" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "code" character varying(80) NOT NULL,
        "country_code" character(2) NOT NULL DEFAULT 'CO',
        "timezone" character varying(60) NOT NULL DEFAULT 'America/Bogota',
        "working_weekdays" jsonb NOT NULL,
        "holiday_policy" "public"."legal_calendar_versions_holiday_policy_enum" NOT NULL,
        "source_title" character varying(200) NOT NULL,
        "source_url" character varying(500) NOT NULL,
        "effective_from" date NOT NULL,
        "effective_to" date,
        CONSTRAINT "UQ_legal_calendar_versions_code" UNIQUE ("code"),
        CONSTRAINT "CHK_legal_calendar_effective_dates" CHECK ("effective_to" IS NULL OR "effective_to" >= "effective_from"),
        CONSTRAINT "PK_legal_calendar_versions" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "operating_schedules" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "work_center_id" uuid,
        "timezone" character varying(60) NOT NULL DEFAULT 'America/Bogota',
        "working_weekdays" jsonb NOT NULL,
        "starts_at" time NOT NULL,
        "ends_at" time NOT NULL,
        "created_by" uuid NOT NULL,
        "updated_by" uuid NOT NULL,
        CONSTRAINT "CHK_operating_schedule_hours" CHECK ("ends_at" > "starts_at"),
        CONSTRAINT "PK_operating_schedules" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_operating_schedules_company_default" ON "operating_schedules" ("company_id") WHERE "work_center_id" IS NULL AND "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_operating_schedules_center" ON "operating_schedules" ("company_id", "work_center_id") WHERE "work_center_id" IS NOT NULL AND "deleted_at" IS NULL`,
    );

    await queryRunner.query(`
      CREATE TABLE "work_events" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "employee_id" uuid NOT NULL,
        "work_center_id" uuid NOT NULL,
        "work_area_id" uuid,
        "hazard_id" uuid,
        "type" "public"."work_events_type_enum" NOT NULL,
        "accident_severity" "public"."work_events_accident_severity_enum",
        "occurred_on" date,
        "occurred_time" time,
        "diagnosis_received_on" date,
        "diagnosis_issuer" character varying(160),
        "diagnosis_reference" character varying(160),
        "factual_summary" character varying(1000) NOT NULL,
        "mechanism" character varying(300),
        "legal_calendar_version_id" uuid NOT NULL,
        "report_due_on" date,
        "investigation_due_on" date NOT NULL,
        "operating_schedule_snapshot" jsonb,
        "created_by" uuid NOT NULL,
        "updated_by" uuid NOT NULL,
        CONSTRAINT "CHK_work_event_anchor" CHECK (
          ("type" = 'occupational_disease' AND "diagnosis_received_on" IS NOT NULL AND "occurred_on" IS NULL)
          OR ("type" <> 'occupational_disease' AND "occurred_on" IS NOT NULL AND "diagnosis_received_on" IS NULL)
        ),
        CONSTRAINT "CHK_work_event_severity" CHECK (
          ("type" = 'work_accident' AND "accident_severity" IS NOT NULL)
          OR ("type" <> 'work_accident' AND "accident_severity" IS NULL)
        ),
        CONSTRAINT "PK_work_events" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_work_events_company_anchor" ON "work_events" ("company_id", COALESCE("occurred_on", "diagnosis_received_on")) WHERE "deleted_at" IS NULL`,
    );

    await queryRunner.query(`
      CREATE TABLE "work_event_reports" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "event_id" uuid NOT NULL,
        "recipient" "public"."work_event_reports_recipient_enum" NOT NULL,
        "submitted_on" date,
        "filing_number" character varying(120),
        "channel" character varying(80),
        "submitted_by" uuid,
        CONSTRAINT "UQ_work_event_reports_event_recipient" UNIQUE ("event_id", "recipient"),
        CONSTRAINT "CHK_work_event_report_submission" CHECK (
          ("submitted_on" IS NULL AND "filing_number" IS NULL AND "channel" IS NULL AND "submitted_by" IS NULL)
          OR ("submitted_on" IS NOT NULL AND "filing_number" IS NOT NULL AND "channel" IS NOT NULL AND "submitted_by" IS NOT NULL)
        ),
        CONSTRAINT "PK_work_event_reports" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_work_event_reports_company_event" ON "work_event_reports" ("company_id", "event_id") WHERE "deleted_at" IS NULL`,
    );

    await queryRunner.query(
      `ALTER TABLE "operating_schedules" ADD CONSTRAINT "FK_operating_schedules_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "operating_schedules" ADD CONSTRAINT "FK_operating_schedules_center" FOREIGN KEY ("work_center_id") REFERENCES "work_centers"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "operating_schedules" ADD CONSTRAINT "FK_operating_schedules_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "operating_schedules" ADD CONSTRAINT "FK_operating_schedules_updater" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );

    const workEventForeignKeys = [
      ['company', 'company_id', 'companies', 'CASCADE'],
      ['employee', 'employee_id', 'employees', 'RESTRICT'],
      ['center', 'work_center_id', 'work_centers', 'RESTRICT'],
      ['area', 'work_area_id', 'work_areas', 'RESTRICT'],
      ['hazard', 'hazard_id', 'hazards', 'RESTRICT'],
      [
        'calendar',
        'legal_calendar_version_id',
        'legal_calendar_versions',
        'RESTRICT',
      ],
      ['creator', 'created_by', 'users', 'RESTRICT'],
      ['updater', 'updated_by', 'users', 'RESTRICT'],
    ] as const;
    for (const [name, column, table, onDelete] of workEventForeignKeys) {
      await queryRunner.query(
        `ALTER TABLE "work_events" ADD CONSTRAINT "FK_work_events_${name}" FOREIGN KEY ("${column}") REFERENCES "${table}"("id") ON DELETE ${onDelete}`,
      );
    }
    await queryRunner.query(
      `ALTER TABLE "work_event_reports" ADD CONSTRAINT "FK_work_event_reports_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "work_event_reports" ADD CONSTRAINT "FK_work_event_reports_event" FOREIGN KEY ("event_id") REFERENCES "work_events"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "work_event_reports" ADD CONSTRAINT "FK_work_event_reports_submitter" FOREIGN KEY ("submitted_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );

    await queryRunner.query(
      `INSERT INTO "legal_calendar_versions" (
        "id", "code", "country_code", "timezone", "working_weekdays",
        "holiday_policy", "source_title", "source_url", "effective_from"
      ) VALUES (
        '07ac9994-3eb3-4efb-8f88-e519272a3401', 'CO-L51-1983-v1', 'CO',
        'America/Bogota', '[1,2,3,4,5]'::jsonb, 'colombia_law_51_1983',
        'Ley 51 de 1983 — días festivos en Colombia',
        'https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=163193',
        '1983-12-06'
      )`,
    );
    await queryRunner.query(
      `INSERT INTO "permissions" ("id", "name", "description") VALUES
        ('${VIEW_EVENTS_PERMISSION}', 'view:events:own-company', 'Ver eventos de trabajo y sus soportes privados'),
        ('${SAVE_EVENTS_PERMISSION}', 'save:events:own-company', 'Registrar eventos, radicaciones, soportes y horarios operativos')
      ON CONFLICT ("id") DO NOTHING`,
    );
    await queryRunner.query(
      `INSERT INTO "roles_permissions" ("id", "role_id", "permission_id", "enabled") VALUES
        ('6da7d310-5636-4974-844e-3caa904f1511', '${COMPANY_ADMIN_ROLE}', '${VIEW_EVENTS_PERMISSION}', true),
        ('6da7d310-5636-4974-844e-3caa904f1512', '${COMPANY_ADMIN_ROLE}', '${SAVE_EVENTS_PERMISSION}', true)
      ON CONFLICT ("id") DO NOTHING`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "roles_permissions" WHERE "id" IN ('6da7d310-5636-4974-844e-3caa904f1511', '6da7d310-5636-4974-844e-3caa904f1512')`,
    );
    await queryRunner.query(
      `DELETE FROM "permissions" WHERE "id" IN ('${VIEW_EVENTS_PERMISSION}', '${SAVE_EVENTS_PERMISSION}')`,
    );
    await queryRunner.query(
      `DELETE FROM "evidence_documents" WHERE "id" IN (
        SELECT "document_id" FROM "evidence_links" WHERE "target_type" = 'work_event_report'
      )`,
    );
    await queryRunner.query(`DROP TABLE "work_event_reports"`);
    await queryRunner.query(`DROP TABLE "work_events"`);
    await queryRunner.query(`DROP TABLE "operating_schedules"`);
    await queryRunner.query(`DROP TABLE "legal_calendar_versions"`);
    await queryRunner.query(
      `DROP TYPE "public"."work_event_reports_recipient_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."work_events_accident_severity_enum"`,
    );
    await queryRunner.query(`DROP TYPE "public"."work_events_type_enum"`);
    await queryRunner.query(
      `DROP TYPE "public"."legal_calendar_versions_holiday_policy_enum"`,
    );

    await queryRunner.query(
      `ALTER TYPE "public"."evidence_links_target_type_enum" RENAME TO "evidence_links_target_type_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."evidence_links_target_type_enum" AS ENUM('responsible_sst', 'social_security_payroll', 'annual_plan_activity', 'medical_evaluation', 'risk_matrix_arl', 'control_measure', 'standard')`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_links" ALTER COLUMN "target_type" TYPE "public"."evidence_links_target_type_enum" USING "target_type"::text::"public"."evidence_links_target_type_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."evidence_links_target_type_enum_old"`,
    );
  }
}
