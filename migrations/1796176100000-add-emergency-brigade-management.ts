import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEmergencyBrigadeManagement1796176100000 implements MigrationInterface {
  name = 'AddEmergencyBrigadeManagement1796176100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."evidence_links_target_type_enum" ADD VALUE IF NOT EXISTS 'emergency_plan_version'`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."evidence_links_target_type_enum" ADD VALUE IF NOT EXISTS 'emergency_plan_dissemination'`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."evidence_links_target_type_enum" ADD VALUE IF NOT EXISTS 'emergency_brigade_version'`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."emergency_brigade_versions_status_enum" AS ENUM('draft', 'formalized', 'superseded')`,
    );
    await queryRunner.query(`
      CREATE TABLE "emergency_brigade_versions" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "validity_year" smallint NOT NULL,
        "version_number" smallint NOT NULL,
        "status" "public"."emergency_brigade_versions_status_enum" NOT NULL,
        "plan_version_id" uuid NOT NULL,
        "title" character varying(200) NOT NULL,
        "coverage_requirements" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "members" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "notes" text,
        "document_id" uuid,
        "evidence_version_id" uuid,
        "document_hash" character(64),
        "formalized_at" TIMESTAMP WITH TIME ZONE,
        "formalized_by" uuid,
        "authority_type" character varying(40),
        "authority_role_snapshot" character varying(160),
        "authority_name_snapshot" character varying(220),
        "created_by" uuid NOT NULL,
        "updated_by" uuid NOT NULL,
        CONSTRAINT "PK_emergency_brigade_versions" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_emergency_brigade_version_number" UNIQUE ("company_id", "version_number")
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_emergency_brigade_open_draft"
      ON "emergency_brigade_versions" ("company_id", "validity_year")
      WHERE "status" = 'draft'
    `);
    await this.addForeignKeys(queryRunner);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "evidence_links" WHERE "target_type" = 'emergency_brigade_version'`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."UQ_emergency_brigade_open_draft"`,
    );
    await queryRunner.query(`DROP TABLE "emergency_brigade_versions"`);
    await queryRunner.query(
      `DROP TYPE "public"."emergency_brigade_versions_status_enum"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."evidence_links_target_type_enum" RENAME TO "evidence_links_target_type_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."evidence_links_target_type_enum" AS ENUM('responsible_sst', 'social_security_payroll', 'annual_plan_activity', 'medical_evaluation', 'medical_restriction', 'risk_matrix_arl', 'control_measure', 'standard', 'work_event_report', 'investigation_action', 'copasst_period', 'copasst_commitment', 'coexistence_period', 'sst_policy_version', 'sst_policy_dissemination', 'health_diagnosis_report', 'occupational_medicine_activity', 'maintenance_execution', 'ppe_delivery', 'emergency_plan_version', 'emergency_plan_dissemination')`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_links" ALTER COLUMN "target_type" TYPE "public"."evidence_links_target_type_enum" USING "target_type"::text::"public"."evidence_links_target_type_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."evidence_links_target_type_enum_old"`,
    );
  }

  private async addForeignKeys(queryRunner: QueryRunner): Promise<void> {
    const statements = [
      `ALTER TABLE "emergency_brigade_versions" ADD CONSTRAINT "FK_emergency_brigade_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
      `ALTER TABLE "emergency_brigade_versions" ADD CONSTRAINT "FK_emergency_brigade_plan" FOREIGN KEY ("plan_version_id") REFERENCES "emergency_plan_versions"("id") ON DELETE RESTRICT`,
      `ALTER TABLE "emergency_brigade_versions" ADD CONSTRAINT "FK_emergency_brigade_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
      `ALTER TABLE "emergency_brigade_versions" ADD CONSTRAINT "FK_emergency_brigade_updater" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
      `ALTER TABLE "emergency_brigade_versions" ADD CONSTRAINT "FK_emergency_brigade_formalizer" FOREIGN KEY ("formalized_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    ];
    for (const statement of statements) await queryRunner.query(statement);
  }
}
