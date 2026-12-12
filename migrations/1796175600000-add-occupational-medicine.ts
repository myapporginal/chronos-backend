import { MigrationInterface, QueryRunner } from 'typeorm';

const UP_QUERIES = [
  `ALTER TYPE "public"."evidence_links_target_type_enum" ADD VALUE IF NOT EXISTS 'occupational_medicine_activity'`,
  `CREATE TYPE "public"."occupational_medicine_activities_activity_type_enum" AS ENUM('occupational_medicine', 'prevention', 'health_promotion', 'epidemiological_surveillance')`,
  `CREATE TYPE "public"."occupational_medicine_activities_source_type_enum" AS ENUM('health_diagnosis', 'priority_risk')`,
  `CREATE TYPE "public"."occupational_medicine_activities_status_enum" AS ENUM('planned', 'completed', 'cancelled')`,
  `
    CREATE TABLE "occupational_medicine_activities" (
      "id" uuid NOT NULL,
      "created_at" TIMESTAMP NOT NULL DEFAULT now(),
      "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
      "deleted_at" TIMESTAMP,
      "company_id" uuid NOT NULL,
      "year" smallint NOT NULL,
      "activity_type" "public"."occupational_medicine_activities_activity_type_enum" NOT NULL,
      "source_type" "public"."occupational_medicine_activities_source_type_enum" NOT NULL,
      "source_id" uuid NOT NULL,
      "source_label_snapshot" character varying(300) NOT NULL,
      "title" character varying(180) NOT NULL,
      "population" character varying(500) NOT NULL,
      "responsible_name" character varying(180) NOT NULL,
      "planned_on" date NOT NULL,
      "status" "public"."occupational_medicine_activities_status_enum" NOT NULL DEFAULT 'planned',
      "executed_on" date,
      "result" text,
      "annual_plan_activity_id" uuid,
      "training_id" uuid,
      "evidence_document_id" uuid,
      "created_by" uuid NOT NULL,
      "updated_by" uuid NOT NULL,
      CONSTRAINT "CHK_occupational_medicine_year" CHECK ("year" BETWEEN 2000 AND 2100),
      CONSTRAINT "CHK_occupational_medicine_execution" CHECK ("executed_on" IS NULL OR "executed_on" >= "planned_on"),
      CONSTRAINT "PK_occupational_medicine_activities" PRIMARY KEY ("id")
    )
  `,
  `CREATE INDEX "IDX_occupational_medicine_company_year" ON "occupational_medicine_activities" ("company_id", "year")`,
  `ALTER TABLE "occupational_medicine_activities" ADD CONSTRAINT "FK_occupational_medicine_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
  `ALTER TABLE "occupational_medicine_activities" ADD CONSTRAINT "FK_occupational_medicine_plan_activity" FOREIGN KEY ("annual_plan_activity_id") REFERENCES "sst_annual_plan_activities"("id") ON DELETE SET NULL`,
  `ALTER TABLE "occupational_medicine_activities" ADD CONSTRAINT "FK_occupational_medicine_training" FOREIGN KEY ("training_id") REFERENCES "sst_trainings"("id") ON DELETE SET NULL`,
  `ALTER TABLE "occupational_medicine_activities" ADD CONSTRAINT "FK_occupational_medicine_evidence" FOREIGN KEY ("evidence_document_id") REFERENCES "evidence_documents"("id") ON DELETE RESTRICT`,
  `ALTER TABLE "occupational_medicine_activities" ADD CONSTRAINT "FK_occupational_medicine_created_by" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
  `ALTER TABLE "occupational_medicine_activities" ADD CONSTRAINT "FK_occupational_medicine_updated_by" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
];

const DOWN_QUERIES = [
  `DELETE FROM "evidence_links" WHERE "target_type" = 'occupational_medicine_activity'`,
  `DROP TABLE "occupational_medicine_activities"`,
  `DROP TYPE "public"."occupational_medicine_activities_status_enum"`,
  `DROP TYPE "public"."occupational_medicine_activities_source_type_enum"`,
  `DROP TYPE "public"."occupational_medicine_activities_activity_type_enum"`,
  `ALTER TYPE "public"."evidence_links_target_type_enum" RENAME TO "evidence_links_target_type_enum_old"`,
  `CREATE TYPE "public"."evidence_links_target_type_enum" AS ENUM('responsible_sst', 'social_security_payroll', 'annual_plan_activity', 'medical_evaluation', 'risk_matrix_arl', 'control_measure', 'standard', 'work_event_report', 'investigation_action', 'copasst_period', 'copasst_commitment', 'coexistence_period', 'sst_policy_version', 'sst_policy_dissemination', 'health_diagnosis_report')`,
  `ALTER TABLE "evidence_links" ALTER COLUMN "target_type" TYPE "public"."evidence_links_target_type_enum" USING "target_type"::text::"public"."evidence_links_target_type_enum"`,
  `DROP TYPE "public"."evidence_links_target_type_enum_old"`,
];

export class AddOccupationalMedicine1796175600000 implements MigrationInterface {
  name = 'AddOccupationalMedicine1796175600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    for (const query of UP_QUERIES) await queryRunner.query(query);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const query of DOWN_QUERIES) await queryRunner.query(query);
  }
}
