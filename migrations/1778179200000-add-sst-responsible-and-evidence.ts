import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSstResponsibleAndEvidence1778179200000 implements MigrationInterface {
  name = 'AddSstResponsibleAndEvidence1778179200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."sst_responsibles_education_level_enum" AS ENUM('technician', 'technologist', 'professional', 'postgraduate')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."sst_responsible_evidence_evidence_type_enum" AS ENUM('designation', 'sst_license', 'course_50_hours', 'experience_support')`,
    );
    await queryRunner.query(
      `CREATE TABLE "sst_responsibles" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "full_name" character varying(160) NOT NULL,
        "document_type" character varying(4) NOT NULL,
        "document_number" character varying(30) NOT NULL,
        "education_level" "public"."sst_responsibles_education_level_enum" NOT NULL,
        "license_number" character varying(80) NOT NULL,
        "license_expires_at" date NOT NULL,
        "course_50_hours_completed_at" date NOT NULL,
        "experience_months" smallint NOT NULL,
        "designation_date" date NOT NULL,
        "updated_by" uuid NOT NULL,
        CONSTRAINT "UQ_sst_responsibles_company" UNIQUE ("company_id"),
        CONSTRAINT "PK_sst_responsibles" PRIMARY KEY ("id")
      )`,
    );
    await queryRunner.query(
      `CREATE TABLE "sst_responsible_evidence" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "evidence_type" "public"."sst_responsible_evidence_evidence_type_enum" NOT NULL,
        "original_name" character varying(255) NOT NULL,
        "storage_key" character varying(500) NOT NULL,
        "mime_type" character varying(100) NOT NULL,
        "size_bytes" integer NOT NULL,
        "version" smallint NOT NULL,
        "is_current" boolean NOT NULL DEFAULT true,
        "uploaded_by" uuid NOT NULL,
        CONSTRAINT "PK_sst_responsible_evidence" PRIMARY KEY ("id")
      )`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_sst_responsible_evidence_current" ON "sst_responsible_evidence" ("company_id", "evidence_type") WHERE "is_current" = true AND "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_sst_responsible_evidence_version" ON "sst_responsible_evidence" ("company_id", "evidence_type", "version")`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_responsibles" ADD CONSTRAINT "FK_sst_responsibles_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_responsibles" ADD CONSTRAINT "FK_sst_responsibles_updated_by" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_responsible_evidence" ADD CONSTRAINT "FK_sst_responsible_evidence_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_responsible_evidence" ADD CONSTRAINT "FK_sst_responsible_evidence_user" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "sst_responsible_evidence" DROP CONSTRAINT "FK_sst_responsible_evidence_user"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_responsible_evidence" DROP CONSTRAINT "FK_sst_responsible_evidence_company"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_responsibles" DROP CONSTRAINT "FK_sst_responsibles_updated_by"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_responsibles" DROP CONSTRAINT "FK_sst_responsibles_company"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_sst_responsible_evidence_version"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_sst_responsible_evidence_current"`,
    );
    await queryRunner.query(`DROP TABLE "sst_responsible_evidence"`);
    await queryRunner.query(`DROP TABLE "sst_responsibles"`);
    await queryRunner.query(
      `DROP TYPE "public"."sst_responsible_evidence_evidence_type_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."sst_responsibles_education_level_enum"`,
    );
  }
}
