import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMedicalEvaluations1778697600000 implements MigrationInterface {
  name = 'AddMedicalEvaluations1778697600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."sst_medical_evaluations_type_enum" AS ENUM('pre_employment', 'periodic', 'exit')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."sst_medical_evaluations_aptitude_enum" AS ENUM('fit', 'fit_with_restrictions', 'unfit')`,
    );
    await queryRunner.query(`
      CREATE TABLE "sst_medical_evaluations" (
        "id" uuid NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL, "employee_id" uuid NOT NULL,
        "type" "public"."sst_medical_evaluations_type_enum" NOT NULL,
        "evaluation_date" date NOT NULL,
        "provider_name" character varying(180) NOT NULL,
        "provider_license" character varying(80),
        "aptitude" "public"."sst_medical_evaluations_aptitude_enum" NOT NULL,
        "recommendations" text, "restrictions" text,
        "next_evaluation_date" date, "version" smallint NOT NULL DEFAULT 1,
        "created_by" uuid NOT NULL, "updated_by" uuid NOT NULL,
        CONSTRAINT "CHK_medical_evaluation_next_date" CHECK ("next_evaluation_date" IS NULL OR "next_evaluation_date" >= "evaluation_date"),
        CONSTRAINT "PK_sst_medical_evaluations" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "sst_medical_evaluation_evidence" (
        "id" uuid NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL, "evaluation_id" uuid NOT NULL,
        "original_name" character varying(255) NOT NULL,
        "storage_key" character varying(500) NOT NULL,
        "mime_type" character varying(100) NOT NULL, "size_bytes" integer NOT NULL,
        "version" smallint NOT NULL, "is_current" boolean NOT NULL DEFAULT true,
        "uploaded_by" uuid NOT NULL,
        CONSTRAINT "PK_sst_medical_evaluation_evidence" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "sst_medical_evaluation_revisions" (
        "id" uuid NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL, "evaluation_id" uuid NOT NULL,
        "version" smallint NOT NULL, "snapshot" jsonb NOT NULL,
        "changed_by" uuid NOT NULL,
        CONSTRAINT "PK_sst_medical_evaluation_revisions" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_medical_evaluation_company_employee" ON "sst_medical_evaluations" ("company_id", "employee_id", "evaluation_date")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_medical_evaluation_next_date" ON "sst_medical_evaluations" ("company_id", "next_evaluation_date") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_medical_evaluation_evidence_current" ON "sst_medical_evaluation_evidence" ("evaluation_id") WHERE "is_current" = true AND "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_medical_evaluation_evidence_version" ON "sst_medical_evaluation_evidence" ("evaluation_id", "version")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_medical_evaluation_revision_version" ON "sst_medical_evaluation_revisions" ("evaluation_id", "version")`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_evaluations" ADD CONSTRAINT "FK_medical_evaluation_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_evaluations" ADD CONSTRAINT "FK_medical_evaluation_employee" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_evaluations" ADD CONSTRAINT "FK_medical_evaluation_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_evaluations" ADD CONSTRAINT "FK_medical_evaluation_updater" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_evaluation_evidence" ADD CONSTRAINT "FK_medical_evidence_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_evaluation_evidence" ADD CONSTRAINT "FK_medical_evidence_evaluation" FOREIGN KEY ("evaluation_id") REFERENCES "sst_medical_evaluations"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_evaluation_evidence" ADD CONSTRAINT "FK_medical_evidence_uploader" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_evaluation_revisions" ADD CONSTRAINT "FK_medical_revision_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_evaluation_revisions" ADD CONSTRAINT "FK_medical_revision_evaluation" FOREIGN KEY ("evaluation_id") REFERENCES "sst_medical_evaluations"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_evaluation_revisions" ADD CONSTRAINT "FK_medical_revision_user" FOREIGN KEY ("changed_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "sst_medical_evaluation_revisions"`);
    await queryRunner.query(`DROP TABLE "sst_medical_evaluation_evidence"`);
    await queryRunner.query(`DROP TABLE "sst_medical_evaluations"`);
    await queryRunner.query(
      `DROP TYPE "public"."sst_medical_evaluations_aptitude_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."sst_medical_evaluations_type_enum"`,
    );
  }
}
