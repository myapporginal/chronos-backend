import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDocumentaryArchive1796175300000 implements MigrationInterface {
  name = 'AddDocumentaryArchive1796175300000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."documentary_archive_category_enum" AS ENUM('sst_policy', 'hazard_management', 'medical_concepts', 'emergency_preparedness', 'copasst', 'social_security', 'communications', 'other')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."documentary_archive_trigger_enum" AS ENUM('document_date', 'validity_end', 'employment_end')`,
    );
    await queryRunner.query(`
      CREATE TABLE "documentary_archive_policy_versions" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "category" "public"."documentary_archive_category_enum" NOT NULL,
        "version" smallint NOT NULL,
        "retention_years" smallint NOT NULL,
        "trigger" "public"."documentary_archive_trigger_enum" NOT NULL,
        "legal_minimum_years" smallint NOT NULL DEFAULT 0,
        "is_current" boolean NOT NULL DEFAULT true,
        "change_reason" character varying(1000),
        "created_by" uuid NOT NULL,
        CONSTRAINT "CHK_archive_policy_retention" CHECK ("retention_years" BETWEEN 1 AND 100),
        CONSTRAINT "CHK_archive_policy_legal_floor" CHECK ("retention_years" >= "legal_minimum_years"),
        CONSTRAINT "PK_documentary_archive_policy_versions" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_archive_policy_version" ON "documentary_archive_policy_versions" ("company_id", "category", "version") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_archive_policy_current" ON "documentary_archive_policy_versions" ("company_id", "category") WHERE "is_current" = true AND "deleted_at" IS NULL`,
    );
    await queryRunner.query(`
      CREATE TABLE "documentary_archive_records" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "document_id" uuid NOT NULL,
        "category" "public"."documentary_archive_category_enum" NOT NULL,
        "policy_version_id" uuid NOT NULL,
        "custodian_name" character varying(180) NOT NULL,
        "storage_location" character varying(240) NOT NULL,
        "retention_start_date" date,
        "retention_years_override" smallint,
        "extension_reason" character varying(1000),
        "configured_by" uuid NOT NULL,
        CONSTRAINT "CHK_archive_record_override" CHECK ("retention_years_override" IS NULL OR "retention_years_override" BETWEEN 1 AND 100),
        CONSTRAINT "PK_documentary_archive_records" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_archive_record_document" ON "documentary_archive_records" ("company_id", "document_id") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_archive_record_category" ON "documentary_archive_records" ("company_id", "category") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "documentary_archive_policy_versions" ADD CONSTRAINT "FK_archive_policy_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "documentary_archive_policy_versions" ADD CONSTRAINT "FK_archive_policy_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "documentary_archive_records" ADD CONSTRAINT "FK_archive_record_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "documentary_archive_records" ADD CONSTRAINT "FK_archive_record_document" FOREIGN KEY ("document_id") REFERENCES "evidence_documents"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "documentary_archive_records" ADD CONSTRAINT "FK_archive_record_policy" FOREIGN KEY ("policy_version_id") REFERENCES "documentary_archive_policy_versions"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "documentary_archive_records" ADD CONSTRAINT "FK_archive_record_user" FOREIGN KEY ("configured_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "documentary_archive_records" DROP CONSTRAINT "FK_archive_record_user"`,
    );
    await queryRunner.query(
      `ALTER TABLE "documentary_archive_records" DROP CONSTRAINT "FK_archive_record_policy"`,
    );
    await queryRunner.query(
      `ALTER TABLE "documentary_archive_records" DROP CONSTRAINT "FK_archive_record_document"`,
    );
    await queryRunner.query(
      `ALTER TABLE "documentary_archive_records" DROP CONSTRAINT "FK_archive_record_company"`,
    );
    await queryRunner.query(
      `ALTER TABLE "documentary_archive_policy_versions" DROP CONSTRAINT "FK_archive_policy_creator"`,
    );
    await queryRunner.query(
      `ALTER TABLE "documentary_archive_policy_versions" DROP CONSTRAINT "FK_archive_policy_company"`,
    );
    await queryRunner.query(`DROP TABLE "documentary_archive_records"`);
    await queryRunner.query(`DROP TABLE "documentary_archive_policy_versions"`);
    await queryRunner.query(
      `DROP TYPE "public"."documentary_archive_trigger_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."documentary_archive_category_enum"`,
    );
  }
}
