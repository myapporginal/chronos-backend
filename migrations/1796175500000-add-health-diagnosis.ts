import { MigrationInterface, QueryRunner } from 'typeorm';

const UP_QUERIES = [
  `ALTER TYPE "public"."evidence_links_target_type_enum" ADD VALUE IF NOT EXISTS 'health_diagnosis_report'`,
  `CREATE TYPE "public"."employees_reported_sex_enum" AS ENUM('female', 'male', 'intersex', 'prefer_not_to_answer')`,
  `CREATE TYPE "public"."employees_education_level_enum" AS ENUM('none', 'primary', 'secondary', 'technical', 'technological', 'university', 'postgraduate', 'prefer_not_to_answer')`,
  `ALTER TABLE "employees" ADD "birth_date" date`,
  `ALTER TABLE "employees" ADD "reported_sex" "public"."employees_reported_sex_enum"`,
  `ALTER TABLE "employees" ADD "education_level" "public"."employees_education_level_enum"`,
  `CREATE TYPE "public"."health_diagnoses_status_enum" AS ENUM('draft', 'closed')`,
  `
    CREATE TABLE "health_diagnoses" (
      "id" uuid NOT NULL,
      "created_at" TIMESTAMP NOT NULL DEFAULT now(),
      "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
      "deleted_at" TIMESTAMP,
      "company_id" uuid NOT NULL,
      "year" smallint NOT NULL,
      "revision" smallint NOT NULL DEFAULT 1,
      "cutoff_date" date NOT NULL,
      "status" "public"."health_diagnoses_status_enum" NOT NULL DEFAULT 'draft',
      "correction_reason" character varying(500),
      "previous_revision_id" uuid,
      "provider_name" character varying(180),
      "professional_name" character varying(180),
      "professional_license" character varying(100),
      "issued_on" date,
      "period_start" date,
      "period_end" date,
      "evaluated_count" integer,
      "receiver_name" character varying(180),
      "is_anonymized" boolean NOT NULL DEFAULT false,
      "completed_components" jsonb NOT NULL DEFAULT '[]'::jsonb,
      "conclusion" text,
      "priorities" jsonb NOT NULL DEFAULT '[]'::jsonb,
      "evidence_document_id" uuid,
      "profile_snapshot" jsonb,
      "closure_snapshot" jsonb,
      "snapshot_hash" character(64),
      "responsible_snapshot" jsonb,
      "closed_at" TIMESTAMPTZ,
      "closed_by" uuid,
      "created_by" uuid NOT NULL,
      "updated_by" uuid NOT NULL,
      CONSTRAINT "UQ_health_diagnosis_company_year_revision" UNIQUE ("company_id", "year", "revision"),
      CONSTRAINT "CHK_health_diagnosis_revision" CHECK ("revision" > 0),
      CONSTRAINT "CHK_health_diagnosis_evaluated_count" CHECK ("evaluated_count" IS NULL OR "evaluated_count" > 0),
      CONSTRAINT "CHK_health_diagnosis_period" CHECK ("period_end" IS NULL OR "period_start" IS NULL OR "period_end" >= "period_start"),
      CONSTRAINT "PK_health_diagnoses" PRIMARY KEY ("id")
    )
  `,
  `ALTER TABLE "health_diagnoses" ADD CONSTRAINT "FK_health_diagnosis_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
  `ALTER TABLE "health_diagnoses" ADD CONSTRAINT "FK_health_diagnosis_previous" FOREIGN KEY ("previous_revision_id") REFERENCES "health_diagnoses"("id") ON DELETE RESTRICT`,
  `ALTER TABLE "health_diagnoses" ADD CONSTRAINT "FK_health_diagnosis_evidence" FOREIGN KEY ("evidence_document_id") REFERENCES "evidence_documents"("id") ON DELETE RESTRICT`,
  `ALTER TABLE "health_diagnoses" ADD CONSTRAINT "FK_health_diagnosis_closed_by" FOREIGN KEY ("closed_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
  `ALTER TABLE "health_diagnoses" ADD CONSTRAINT "FK_health_diagnosis_created_by" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
  `ALTER TABLE "health_diagnoses" ADD CONSTRAINT "FK_health_diagnosis_updated_by" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
];

const DOWN_QUERIES = [
  `DELETE FROM "evidence_links" WHERE "target_type" = 'health_diagnosis_report'`,
  `DROP TABLE "health_diagnoses"`,
  `DROP TYPE "public"."health_diagnoses_status_enum"`,
  `ALTER TABLE "employees" DROP COLUMN "education_level"`,
  `ALTER TABLE "employees" DROP COLUMN "reported_sex"`,
  `ALTER TABLE "employees" DROP COLUMN "birth_date"`,
  `DROP TYPE "public"."employees_education_level_enum"`,
  `DROP TYPE "public"."employees_reported_sex_enum"`,
  `ALTER TYPE "public"."evidence_links_target_type_enum" RENAME TO "evidence_links_target_type_enum_old"`,
  `CREATE TYPE "public"."evidence_links_target_type_enum" AS ENUM('responsible_sst', 'social_security_payroll', 'annual_plan_activity', 'medical_evaluation', 'risk_matrix_arl', 'control_measure', 'standard', 'work_event_report', 'investigation_action', 'copasst_period', 'copasst_commitment', 'coexistence_period', 'sst_policy_version', 'sst_policy_dissemination')`,
  `ALTER TABLE "evidence_links" ALTER COLUMN "target_type" TYPE "public"."evidence_links_target_type_enum" USING "target_type"::text::"public"."evidence_links_target_type_enum"`,
  `DROP TYPE "public"."evidence_links_target_type_enum_old"`,
];

export class AddHealthDiagnosis1796175500000 implements MigrationInterface {
  name = 'AddHealthDiagnosis1796175500000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await runQueries(queryRunner, UP_QUERIES);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await runQueries(queryRunner, DOWN_QUERIES);
  }
}

async function runQueries(
  queryRunner: QueryRunner,
  queries: string[],
): Promise<void> {
  for (const query of queries) await queryRunner.query(query);
}
