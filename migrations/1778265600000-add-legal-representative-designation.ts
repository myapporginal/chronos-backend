import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLegalRepresentativeDesignation1778265600000 implements MigrationInterface {
  name = 'AddLegalRepresentativeDesignation1778265600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "legal_representatives" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "document_type" character varying(10) NOT NULL,
        "document_number" character varying(30) NOT NULL,
        "job_title" character varying(120) NOT NULL,
        "updated_by" uuid NOT NULL,
        CONSTRAINT "UQ_legal_representatives_company" UNIQUE ("company_id"),
        CONSTRAINT "UQ_legal_representatives_user" UNIQUE ("user_id"),
        CONSTRAINT "PK_legal_representatives" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "legal_representative_activations" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "representative_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "token_hash" character varying(64) NOT NULL,
        "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "used_at" TIMESTAMP WITH TIME ZONE,
        "created_by" uuid NOT NULL,
        CONSTRAINT "UQ_legal_representative_activation_token" UNIQUE ("token_hash"),
        CONSTRAINT "PK_legal_representative_activations" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "sst_designation_acceptances" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "responsible_id" uuid NOT NULL,
        "representative_id" uuid NOT NULL,
        "accepted_by" uuid NOT NULL,
        "accepted_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "declaration_version" character varying(50) NOT NULL,
        "declaration_text" text NOT NULL,
        "snapshot" jsonb NOT NULL,
        "snapshot_hash" character varying(64) NOT NULL,
        CONSTRAINT "UQ_sst_designation_acceptance_snapshot" UNIQUE ("company_id", "snapshot_hash", "accepted_by"),
        CONSTRAINT "PK_sst_designation_acceptances" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_legal_representative_activations_lookup" ON "legal_representative_activations" ("representative_id", "expires_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_sst_designation_acceptances_company" ON "sst_designation_acceptances" ("company_id", "accepted_at" DESC)`,
    );
    await queryRunner.query(
      `ALTER TABLE "legal_representatives" ADD CONSTRAINT "FK_legal_representatives_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "legal_representatives" ADD CONSTRAINT "FK_legal_representatives_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "legal_representatives" ADD CONSTRAINT "FK_legal_representatives_updated_by" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "legal_representative_activations" ADD CONSTRAINT "FK_legal_representative_activations_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "legal_representative_activations" ADD CONSTRAINT "FK_legal_representative_activations_representative" FOREIGN KEY ("representative_id") REFERENCES "legal_representatives"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "legal_representative_activations" ADD CONSTRAINT "FK_legal_representative_activations_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "legal_representative_activations" ADD CONSTRAINT "FK_legal_representative_activations_created_by" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_designation_acceptances" ADD CONSTRAINT "FK_sst_designation_acceptances_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_designation_acceptances" ADD CONSTRAINT "FK_sst_designation_acceptances_responsible" FOREIGN KEY ("responsible_id") REFERENCES "sst_responsibles"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_designation_acceptances" ADD CONSTRAINT "FK_sst_designation_acceptances_representative" FOREIGN KEY ("representative_id") REFERENCES "legal_representatives"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_designation_acceptances" ADD CONSTRAINT "FK_sst_designation_acceptances_user" FOREIGN KEY ("accepted_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "sst_designation_acceptances" DROP CONSTRAINT "FK_sst_designation_acceptances_user"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_designation_acceptances" DROP CONSTRAINT "FK_sst_designation_acceptances_representative"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_designation_acceptances" DROP CONSTRAINT "FK_sst_designation_acceptances_responsible"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_designation_acceptances" DROP CONSTRAINT "FK_sst_designation_acceptances_company"`,
    );
    await queryRunner.query(`DROP TABLE "sst_designation_acceptances"`);
    await queryRunner.query(`DROP TABLE "legal_representative_activations"`);
    await queryRunner.query(`DROP TABLE "legal_representatives"`);
  }
}
