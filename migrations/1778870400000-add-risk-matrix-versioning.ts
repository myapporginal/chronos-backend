import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRiskMatrixVersioning1778870400000 implements MigrationInterface {
  name = 'AddRiskMatrixVersioning1778870400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "risk_matrices_status_enum" AS ENUM ('draft', 'approved')`,
    );
    await queryRunner.query(`
      CREATE TABLE "risk_matrices" (
        "id" uuid NOT NULL,
        "company_id" uuid NOT NULL,
        "current_version" smallint NOT NULL DEFAULT 1,
        "status" "risk_matrices_status_enum" NOT NULL DEFAULT 'draft',
        "updated_by" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        CONSTRAINT "UQ_risk_matrices_company" UNIQUE ("company_id"),
        CONSTRAINT "PK_risk_matrices" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "risk_matrix_versions" (
        "id" uuid NOT NULL,
        "company_id" uuid NOT NULL,
        "matrix_id" uuid NOT NULL,
        "version" smallint NOT NULL,
        "assessment_count" integer NOT NULL,
        "technical_responsible_id" uuid NOT NULL,
        "approved_by" uuid NOT NULL,
        "approved_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "declaration_version" character varying(50) NOT NULL,
        "declaration_text" text NOT NULL,
        "note" text,
        "snapshot" jsonb NOT NULL,
        "snapshot_hash" character(64) NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        CONSTRAINT "UQ_risk_matrix_versions_matrix_version" UNIQUE ("matrix_id", "version"),
        CONSTRAINT "PK_risk_matrix_versions" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_risk_matrix_versions_company" ON "risk_matrix_versions" ("company_id", "approved_at")`,
    );
    await queryRunner.query(
      `ALTER TABLE "risk_matrices" ADD CONSTRAINT "FK_risk_matrices_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "risk_matrices" ADD CONSTRAINT "FK_risk_matrices_updated_by" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "risk_matrix_versions" ADD CONSTRAINT "FK_risk_matrix_versions_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "risk_matrix_versions" ADD CONSTRAINT "FK_risk_matrix_versions_matrix" FOREIGN KEY ("matrix_id") REFERENCES "risk_matrices"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "risk_matrix_versions" ADD CONSTRAINT "FK_risk_matrix_versions_responsible" FOREIGN KEY ("technical_responsible_id") REFERENCES "sst_responsibles"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "risk_matrix_versions" ADD CONSTRAINT "FK_risk_matrix_versions_approved_by" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `INSERT INTO "permissions" ("id", "name", "description") VALUES ('d41fd8de-cfe7-41e3-8a4c-fb7413477a03', 'approve:risk-assessment:own-company', 'Aprobar técnicamente una versión de la matriz de peligros') ON CONFLICT ("name") DO NOTHING`,
    );
    await queryRunner.query(`
      INSERT INTO "roles_permissions" ("id", "role_id", "permission_id", "enabled") VALUES
        ('3b6afe23-ecc2-41a5-8cb8-f9a1215bc105', '0b09d0db-faac-4e6b-96f1-bcf702b136dc', 'd41fd8de-cfe7-41e3-8a4c-fb7413477a03', true),
        ('3b6afe23-ecc2-41a5-8cb8-f9a1215bc106', '55c2cd14-fa96-464b-a2c9-d2e193cda5cc', 'd41fd8de-cfe7-41e3-8a4c-fb7413477a03', true)
      ON CONFLICT ("id") DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "roles_permissions" WHERE "id" IN ('3b6afe23-ecc2-41a5-8cb8-f9a1215bc105', '3b6afe23-ecc2-41a5-8cb8-f9a1215bc106')`,
    );
    await queryRunner.query(
      `DELETE FROM "permissions" WHERE "id" = 'd41fd8de-cfe7-41e3-8a4c-fb7413477a03'`,
    );
    await queryRunner.query(`DROP TABLE "risk_matrix_versions"`);
    await queryRunner.query(`DROP TABLE "risk_matrices"`);
    await queryRunner.query(`DROP TYPE "risk_matrices_status_enum"`);
  }
}
