import { MigrationInterface, QueryRunner } from 'typeorm';

const LEGACY_TABLES = [
  'sst_responsible_evidence',
  'social_security_payroll_evidence',
  'sst_annual_plan_evidence',
  'sst_medical_evaluation_evidence',
  'risk_matrix_arl_evidence',
  'control_measure_evidence',
] as const;

export class AddTransversalEvidence1796170500000 implements MigrationInterface {
  name = 'AddTransversalEvidence1796170500000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of LEGACY_TABLES) {
      await queryRunner.query(
        `ALTER TABLE "${table}" RENAME TO "legacy_ola0_${table}"`,
      );
    }
    await queryRunner.query(
      `ALTER TYPE "public"."sst_responsible_evidence_evidence_type_enum" RENAME TO "legacy_ola0_sst_responsible_evidence_type_enum"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."social_security_payroll_evidence_evidence_type_enum" RENAME TO "legacy_ola0_social_security_payroll_evidence_type_enum"`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."evidence_documents_sensitivity_enum" AS ENUM('internal', 'restricted', 'medical')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."evidence_links_target_type_enum" AS ENUM('responsible_sst', 'social_security_payroll', 'annual_plan_activity', 'medical_evaluation', 'risk_matrix_arl', 'control_measure', 'standard')`,
    );
    await queryRunner.query(`
      CREATE TABLE "evidence_documents" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "validity_year" smallint NOT NULL,
        "classification" character varying(100) NOT NULL,
        "sensitivity" "public"."evidence_documents_sensitivity_enum" NOT NULL,
        "slot_hash" character(64) NOT NULL,
        "current_version_id" uuid,
        "current_content_hash" character(64),
        "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "created_by" uuid NOT NULL,
        "updated_by" uuid NOT NULL,
        CONSTRAINT "PK_evidence_documents" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_evidence_documents_slot" ON "evidence_documents" ("company_id", "slot_hash") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_evidence_documents_company_year" ON "evidence_documents" ("company_id", "validity_year") WHERE "deleted_at" IS NULL`,
    );

    await queryRunner.query(`
      CREATE TABLE "evidence_versions" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "document_id" uuid NOT NULL,
        "version_number" smallint NOT NULL,
        "original_name" character varying(255) NOT NULL,
        "storage_key" character varying(500) NOT NULL,
        "mime_type" character varying(100) NOT NULL,
        "size_bytes" integer NOT NULL,
        "content_hash" character(64) NOT NULL,
        "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "uploaded_by" uuid NOT NULL,
        CONSTRAINT "UQ_evidence_versions_document_number" UNIQUE ("document_id", "version_number"),
        CONSTRAINT "PK_evidence_versions" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_evidence_versions_hash" ON "evidence_versions" ("content_hash") WHERE "deleted_at" IS NULL`,
    );

    await queryRunner.query(`
      CREATE TABLE "evidence_links" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "document_id" uuid NOT NULL,
        "standard_code" character varying(20),
        "target_type" "public"."evidence_links_target_type_enum" NOT NULL,
        "target_id" uuid NOT NULL,
        "context_key" character varying(160),
        CONSTRAINT "PK_evidence_links" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_evidence_links_domain" ON "evidence_links" ("document_id", "target_type", "target_id", COALESCE("context_key", '')) WHERE "standard_code" IS NULL AND "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_evidence_links_standard" ON "evidence_links" ("document_id", "standard_code") WHERE "standard_code" IS NOT NULL AND "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_evidence_links_tenant_target" ON "evidence_links" ("company_id", "target_type", "target_id") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_evidence_links_tenant_standard" ON "evidence_links" ("company_id", "standard_code") WHERE "standard_code" IS NOT NULL AND "deleted_at" IS NULL`,
    );

    await queryRunner.query(`
      CREATE TABLE "audit_events" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "actor_id" uuid NOT NULL,
        "action" character varying(100) NOT NULL,
        "entity_type" character varying(100) NOT NULL,
        "entity_id" uuid NOT NULL,
        "safe_summary" jsonb NOT NULL DEFAULT '{}'::jsonb,
        CONSTRAINT "PK_audit_events" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_audit_events_tenant_entity" ON "audit_events" ("company_id", "entity_type", "entity_id", "created_at")`,
    );

    await queryRunner.query(
      `ALTER TABLE "evidence_documents" ADD CONSTRAINT "FK_evidence_documents_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_documents" ADD CONSTRAINT "FK_evidence_documents_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_documents" ADD CONSTRAINT "FK_evidence_documents_updater" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_versions" ADD CONSTRAINT "FK_evidence_versions_document" FOREIGN KEY ("document_id") REFERENCES "evidence_documents"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_versions" ADD CONSTRAINT "FK_evidence_versions_uploader" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_documents" ADD CONSTRAINT "FK_evidence_documents_current_version" FOREIGN KEY ("current_version_id") REFERENCES "evidence_versions"("id") ON DELETE SET NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_links" ADD CONSTRAINT "FK_evidence_links_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_links" ADD CONSTRAINT "FK_evidence_links_document" FOREIGN KEY ("document_id") REFERENCES "evidence_documents"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "audit_events" ADD CONSTRAINT "FK_audit_events_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "audit_events" ADD CONSTRAINT "FK_audit_events_actor" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "audit_events"`);
    await queryRunner.query(
      `ALTER TABLE "evidence_documents" DROP CONSTRAINT "FK_evidence_documents_current_version"`,
    );
    await queryRunner.query(`DROP TABLE "evidence_links"`);
    await queryRunner.query(`DROP TABLE "evidence_versions"`);
    await queryRunner.query(`DROP TABLE "evidence_documents"`);
    await queryRunner.query(
      `DROP TYPE "public"."evidence_links_target_type_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."evidence_documents_sensitivity_enum"`,
    );

    await queryRunner.query(
      `ALTER TYPE "public"."legacy_ola0_social_security_payroll_evidence_type_enum" RENAME TO "social_security_payroll_evidence_evidence_type_enum"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."legacy_ola0_sst_responsible_evidence_type_enum" RENAME TO "sst_responsible_evidence_evidence_type_enum"`,
    );
    for (const table of [...LEGACY_TABLES].reverse()) {
      await queryRunner.query(
        `ALTER TABLE "legacy_ola0_${table}" RENAME TO "${table}"`,
      );
    }
  }
}
