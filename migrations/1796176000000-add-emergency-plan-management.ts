import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEmergencyPlanManagement1796176000000 implements MigrationInterface {
  name = 'AddEmergencyPlanManagement1796176000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."emergency_plan_versions_status_enum" AS ENUM('draft', 'published', 'superseded')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."emergency_plan_disseminations_method_enum" AS ENUM('induction', 'training', 'briefing', 'digital', 'physical', 'other')`,
    );
    await queryRunner.query(`
      CREATE TABLE "emergency_plan_versions" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "validity_year" smallint NOT NULL,
        "version_number" smallint NOT NULL,
        "status" "public"."emergency_plan_versions_status_enum" NOT NULL,
        "title" character varying(200) NOT NULL,
        "effective_from" date NOT NULL,
        "valid_until" date,
        "coverage" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "components" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "notes" text,
        "document_id" uuid,
        "evidence_version_id" uuid,
        "document_hash" character(64),
        "published_at" TIMESTAMP WITH TIME ZONE,
        "published_by" uuid,
        "approval_role_snapshot" character varying(160),
        "created_by" uuid NOT NULL,
        "updated_by" uuid NOT NULL,
        CONSTRAINT "PK_emergency_plan_versions" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_emergency_plan_version_number" UNIQUE ("company_id", "version_number")
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_emergency_plan_open_draft"
      ON "emergency_plan_versions" ("company_id", "validity_year")
      WHERE "status" = 'draft'
    `);
    await queryRunner.query(`
      CREATE TABLE "emergency_plan_disseminations" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "plan_version_id" uuid NOT NULL,
        "occurred_on" date NOT NULL,
        "method" "public"."emergency_plan_disseminations_method_enum" NOT NULL,
        "responsible_name" character varying(180) NOT NULL,
        "access_channel" character varying(240) NOT NULL,
        "coverage" jsonb NOT NULL,
        "attendees" jsonb NOT NULL,
        "notes" text,
        "created_by" uuid NOT NULL,
        CONSTRAINT "PK_emergency_plan_disseminations" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "emergency_plan_reviews" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "plan_version_id" uuid NOT NULL,
        "reviewed_on" date NOT NULL,
        "notes" text NOT NULL,
        "created_by" uuid NOT NULL,
        CONSTRAINT "PK_emergency_plan_reviews" PRIMARY KEY ("id")
      )
    `);
    await this.addForeignKeys(queryRunner);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "emergency_plan_reviews"`);
    await queryRunner.query(`DROP TABLE "emergency_plan_disseminations"`);
    await queryRunner.query(
      `DROP INDEX "public"."UQ_emergency_plan_open_draft"`,
    );
    await queryRunner.query(`DROP TABLE "emergency_plan_versions"`);
    await queryRunner.query(
      `DROP TYPE "public"."emergency_plan_disseminations_method_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."emergency_plan_versions_status_enum"`,
    );
  }

  private async addForeignKeys(queryRunner: QueryRunner): Promise<void> {
    const statements = [
      `ALTER TABLE "emergency_plan_versions" ADD CONSTRAINT "FK_emergency_plan_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
      `ALTER TABLE "emergency_plan_versions" ADD CONSTRAINT "FK_emergency_plan_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
      `ALTER TABLE "emergency_plan_versions" ADD CONSTRAINT "FK_emergency_plan_updater" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
      `ALTER TABLE "emergency_plan_versions" ADD CONSTRAINT "FK_emergency_plan_publisher" FOREIGN KEY ("published_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
      `ALTER TABLE "emergency_plan_disseminations" ADD CONSTRAINT "FK_emergency_dissemination_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
      `ALTER TABLE "emergency_plan_disseminations" ADD CONSTRAINT "FK_emergency_dissemination_plan" FOREIGN KEY ("plan_version_id") REFERENCES "emergency_plan_versions"("id") ON DELETE CASCADE`,
      `ALTER TABLE "emergency_plan_disseminations" ADD CONSTRAINT "FK_emergency_dissemination_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
      `ALTER TABLE "emergency_plan_reviews" ADD CONSTRAINT "FK_emergency_review_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
      `ALTER TABLE "emergency_plan_reviews" ADD CONSTRAINT "FK_emergency_review_plan" FOREIGN KEY ("plan_version_id") REFERENCES "emergency_plan_versions"("id") ON DELETE CASCADE`,
      `ALTER TABLE "emergency_plan_reviews" ADD CONSTRAINT "FK_emergency_review_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    ];
    for (const statement of statements) await queryRunner.query(statement);
  }
}
