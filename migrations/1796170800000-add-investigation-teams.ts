import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddInvestigationTeams1796170800000 implements MigrationInterface {
  name = 'AddInvestigationTeams1796170800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."work_event_investigations_status_enum" AS ENUM('draft', 'closed')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."investigation_team_participants_role_enum" AS ENUM('area_responsible', 'copasst_or_vigia', 'sst_responsible', 'licensed_sst_professional', 'other')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."investigation_team_participants_source_enum" AS ENUM('internal', 'external')`,
    );

    await queryRunner.query(`
      CREATE TABLE "work_event_investigations" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "event_id" uuid NOT NULL,
        "status" "public"."work_event_investigations_status_enum" NOT NULL DEFAULT 'draft',
        "team_version" smallint NOT NULL DEFAULT 0,
        "created_by" uuid NOT NULL,
        "updated_by" uuid NOT NULL,
        "closed_at" TIMESTAMP WITH TIME ZONE,
        "closed_by" uuid,
        CONSTRAINT "UQ_work_event_investigations_event" UNIQUE ("event_id"),
        CONSTRAINT "CHK_work_event_investigation_closure" CHECK (
          ("status" = 'draft' AND "closed_at" IS NULL AND "closed_by" IS NULL)
          OR ("status" = 'closed' AND "closed_at" IS NOT NULL AND "closed_by" IS NOT NULL)
        ),
        CONSTRAINT "PK_work_event_investigations" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "investigation_team_participants" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "investigation_id" uuid NOT NULL,
        "team_version" smallint NOT NULL,
        "role" "public"."investigation_team_participants_role_enum" NOT NULL,
        "source" "public"."investigation_team_participants_source_enum" NOT NULL,
        "employee_id" uuid,
        "full_name" character varying(180) NOT NULL,
        "role_title" character varying(180) NOT NULL,
        "organization" character varying(180),
        "license_number" character varying(120),
        "license_issued_by" character varying(180),
        "created_by" uuid NOT NULL,
        CONSTRAINT "CHK_investigation_participant_source" CHECK (
          ("source" = 'internal' AND "employee_id" IS NOT NULL)
          OR ("source" = 'external' AND "employee_id" IS NULL)
        ),
        CONSTRAINT "PK_investigation_team_participants" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_investigation_team_current" ON "investigation_team_participants" ("investigation_id", "team_version") WHERE "deleted_at" IS NULL`,
    );

    await queryRunner.query(
      `ALTER TABLE "work_event_investigations" ADD CONSTRAINT "FK_work_event_investigations_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "work_event_investigations" ADD CONSTRAINT "FK_work_event_investigations_event" FOREIGN KEY ("event_id") REFERENCES "work_events"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "work_event_investigations" ADD CONSTRAINT "FK_work_event_investigations_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "work_event_investigations" ADD CONSTRAINT "FK_work_event_investigations_updater" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "work_event_investigations" ADD CONSTRAINT "FK_work_event_investigations_closer" FOREIGN KEY ("closed_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_team_participants" ADD CONSTRAINT "FK_investigation_team_participants_investigation" FOREIGN KEY ("investigation_id") REFERENCES "work_event_investigations"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_team_participants" ADD CONSTRAINT "FK_investigation_team_participants_employee" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_team_participants" ADD CONSTRAINT "FK_investigation_team_participants_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );

    await queryRunner.query(`
      INSERT INTO "work_event_investigations" (
        "id", "company_id", "event_id", "status", "team_version",
        "created_by", "updated_by", "created_at", "updated_at"
      )
      SELECT (
        substr(md5('investigation:' || event."id"::text), 1, 8) || '-' ||
        substr(md5('investigation:' || event."id"::text), 9, 4) || '-' ||
        substr(md5('investigation:' || event."id"::text), 13, 4) || '-' ||
        substr(md5('investigation:' || event."id"::text), 17, 4) || '-' ||
        substr(md5('investigation:' || event."id"::text), 21, 12)
      )::uuid, event."company_id", event."id", 'draft', 0,
      event."created_by", event."updated_by", event."created_at", event."updated_at"
      FROM "work_events" event
      WHERE event."deleted_at" IS NULL
      ON CONFLICT ("event_id") DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "investigation_team_participants"`);
    await queryRunner.query(`DROP TABLE "work_event_investigations"`);
    await queryRunner.query(
      `DROP TYPE "public"."investigation_team_participants_source_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."investigation_team_participants_role_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."work_event_investigations_status_enum"`,
    );
  }
}
