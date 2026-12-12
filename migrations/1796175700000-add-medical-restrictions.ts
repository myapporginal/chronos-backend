import { MigrationInterface, QueryRunner } from 'typeorm';

const PERMISSION_IDS = [
  '31b9bd5d-3a93-4ccd-903a-96ee8a746001',
  '31b9bd5d-3a93-4ccd-903a-96ee8a746002',
  '31b9bd5d-3a93-4ccd-903a-96ee8a746003',
  '31b9bd5d-3a93-4ccd-903a-96ee8a746004',
];

export class AddMedicalRestrictions1796175700000 implements MigrationInterface {
  name = 'AddMedicalRestrictions1796175700000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."evidence_links_target_type_enum" ADD VALUE IF NOT EXISTS 'medical_restriction'`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."sst_medical_restrictions_recommendation_type_enum" AS ENUM('temporary_restriction', 'permanent_restriction', 'medical_recommendation', 'rehabilitation', 'qualification')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."sst_medical_restrictions_action_type_enum" AS ENUM('pending', 'work_adjustment', 'job_relocation', 'schedule_adjustment', 'rehabilitation', 'qualification_referral', 'other')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."sst_medical_restrictions_status_enum" AS ENUM('pending', 'in_progress', 'implemented', 'closed')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."sst_medical_restrictions_referral_type_enum" AS ENUM('none', 'eps', 'arl', 'qualification_board')`,
    );
    await queryRunner.query(`
      CREATE TABLE "sst_medical_restrictions" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "evaluation_id" uuid NOT NULL,
        "recommendation_type" "public"."sst_medical_restrictions_recommendation_type_enum" NOT NULL,
        "valid_until" date,
        "operational_instruction" text NOT NULL,
        "action_type" "public"."sst_medical_restrictions_action_type_enum" NOT NULL DEFAULT 'pending',
        "status" "public"."sst_medical_restrictions_status_enum" NOT NULL DEFAULT 'pending',
        "responsible_name" character varying(180),
        "due_on" date,
        "implemented_on" date,
        "follow_up_on" date,
        "result" text,
        "referral_type" "public"."sst_medical_restrictions_referral_type_enum" NOT NULL DEFAULT 'none',
        "referral_filed_on" date,
        "referral_reference" character varying(180),
        "version" smallint NOT NULL DEFAULT 1,
        "created_by" uuid NOT NULL,
        "updated_by" uuid NOT NULL,
        CONSTRAINT "PK_sst_medical_restrictions" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "sst_medical_restriction_revisions" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "restriction_id" uuid NOT NULL,
        "version" smallint NOT NULL,
        "snapshot" jsonb NOT NULL,
        "changed_by" uuid NOT NULL,
        CONSTRAINT "PK_sst_medical_restriction_revisions" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_medical_restriction_evaluation" ON "sst_medical_restrictions" ("evaluation_id") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_medical_restriction_company_status" ON "sst_medical_restrictions" ("company_id", "status", "due_on") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_medical_restriction_revision_version" ON "sst_medical_restriction_revisions" ("restriction_id", "version")`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_restrictions" ADD CONSTRAINT "FK_medical_restriction_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_restrictions" ADD CONSTRAINT "FK_medical_restriction_evaluation" FOREIGN KEY ("evaluation_id") REFERENCES "sst_medical_evaluations"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_restrictions" ADD CONSTRAINT "FK_medical_restriction_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_restrictions" ADD CONSTRAINT "FK_medical_restriction_updater" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_restriction_revisions" ADD CONSTRAINT "FK_medical_restriction_revision_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_restriction_revisions" ADD CONSTRAINT "FK_medical_restriction_revision_record" FOREIGN KEY ("restriction_id") REFERENCES "sst_medical_restrictions"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_restriction_revisions" ADD CONSTRAINT "FK_medical_restriction_revision_user" FOREIGN KEY ("changed_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(`
      INSERT INTO "permissions" ("id", "name", "description", "is_active") VALUES
        ('${PERMISSION_IDS[0]}', 'view:medical-records:own-company', 'Consultar conceptos y recomendaciones médicas individuales protegidas', true),
        ('${PERMISSION_IDS[1]}', 'save:medical-records:own-company', 'Registrar conceptos y recomendaciones médicas individuales protegidas', true),
        ('${PERMISSION_IDS[2]}', 'view:medical-actions:own-company', 'Consultar únicamente instrucciones y actuaciones ocupacionales asignadas', true),
        ('${PERMISSION_IDS[3]}', 'save:medical-actions:own-company', 'Gestionar actuaciones empresariales sin acceder al contenido clínico', true)
      ON CONFLICT ("name") DO NOTHING
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "roles_permissions" WHERE "permission_id" = ANY($1::uuid[])`,
      [PERMISSION_IDS],
    );
    await queryRunner.query(
      `DELETE FROM "permissions" WHERE "id" = ANY($1::uuid[])`,
      [PERMISSION_IDS],
    );
    await queryRunner.query(
      `DELETE FROM "evidence_links" WHERE "target_type" = 'medical_restriction'`,
    );
    await queryRunner.query(`DROP TABLE "sst_medical_restriction_revisions"`);
    await queryRunner.query(`DROP TABLE "sst_medical_restrictions"`);
    await queryRunner.query(
      `DROP TYPE "public"."sst_medical_restrictions_referral_type_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."sst_medical_restrictions_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."sst_medical_restrictions_action_type_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."sst_medical_restrictions_recommendation_type_enum"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."evidence_links_target_type_enum" RENAME TO "evidence_links_target_type_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."evidence_links_target_type_enum" AS ENUM('responsible_sst', 'social_security_payroll', 'annual_plan_activity', 'medical_evaluation', 'risk_matrix_arl', 'control_measure', 'standard', 'work_event_report', 'investigation_action', 'copasst_period', 'copasst_commitment', 'coexistence_period', 'sst_policy_version', 'sst_policy_dissemination', 'health_diagnosis_report', 'occupational_medicine_activity')`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_links" ALTER COLUMN "target_type" TYPE "public"."evidence_links_target_type_enum" USING "target_type"::text::"public"."evidence_links_target_type_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."evidence_links_target_type_enum_old"`,
    );
  }
}
