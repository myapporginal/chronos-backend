import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRiskMatrixAssurance1778956800000 implements MigrationInterface {
  name = 'AddRiskMatrixAssurance1778956800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "risk_matrix_participants_role_enum" AS ENUM ('worker', 'arl_advisor', 'other')`,
    );
    await queryRunner.query(
      `CREATE TYPE "risk_matrix_review_triggers_type_enum" AS ENUM ('process_change', 'equipment_change', 'site_change', 'other')`,
    );
    await queryRunner.query(`
      CREATE TABLE "risk_matrix_arl_evidence" (
        "id" uuid NOT NULL,
        "company_id" uuid NOT NULL,
        "matrix_id" uuid NOT NULL,
        "matrix_version" smallint NOT NULL,
        "original_name" character varying(255) NOT NULL,
        "storage_key" character varying(500) NOT NULL,
        "mime_type" character varying(100) NOT NULL,
        "size_bytes" integer NOT NULL,
        "file_version" smallint NOT NULL,
        "is_current" boolean NOT NULL DEFAULT true,
        "visit_date" date NOT NULL,
        "notes" text,
        "uploaded_by" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        CONSTRAINT "UQ_risk_matrix_arl_evidence_file_version" UNIQUE ("matrix_id", "matrix_version", "file_version"),
        CONSTRAINT "PK_risk_matrix_arl_evidence" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "risk_matrix_participants" (
        "id" uuid NOT NULL,
        "company_id" uuid NOT NULL,
        "matrix_id" uuid NOT NULL,
        "matrix_version" smallint NOT NULL,
        "employee_id" uuid,
        "participant_name" character varying(180) NOT NULL,
        "role" "risk_matrix_participants_role_enum" NOT NULL,
        "participated_at" date NOT NULL,
        "contribution" text,
        "created_by" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        CONSTRAINT "PK_risk_matrix_participants" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "risk_matrix_review_triggers" (
        "id" uuid NOT NULL,
        "company_id" uuid NOT NULL,
        "matrix_id" uuid NOT NULL,
        "matrix_version" smallint NOT NULL,
        "type" "risk_matrix_review_triggers_type_enum" NOT NULL,
        "description" text NOT NULL,
        "detected_at" date NOT NULL,
        "resolved_at" TIMESTAMP WITH TIME ZONE,
        "resolved_by_version" smallint,
        "created_by" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        CONSTRAINT "PK_risk_matrix_review_triggers" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_risk_matrix_arl_evidence_company_matrix" ON "risk_matrix_arl_evidence" ("company_id", "matrix_id", "matrix_version")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_risk_matrix_participants_company_matrix" ON "risk_matrix_participants" ("company_id", "matrix_id", "matrix_version")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_risk_matrix_review_triggers_company_matrix" ON "risk_matrix_review_triggers" ("company_id", "matrix_id", "matrix_version")`,
    );
    await queryRunner.query(
      `ALTER TABLE "risk_matrix_arl_evidence" ADD CONSTRAINT "FK_risk_matrix_arl_evidence_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "risk_matrix_arl_evidence" ADD CONSTRAINT "FK_risk_matrix_arl_evidence_matrix" FOREIGN KEY ("matrix_id") REFERENCES "risk_matrices"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "risk_matrix_arl_evidence" ADD CONSTRAINT "FK_risk_matrix_arl_evidence_uploader" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "risk_matrix_participants" ADD CONSTRAINT "FK_risk_matrix_participants_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "risk_matrix_participants" ADD CONSTRAINT "FK_risk_matrix_participants_matrix" FOREIGN KEY ("matrix_id") REFERENCES "risk_matrices"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "risk_matrix_participants" ADD CONSTRAINT "FK_risk_matrix_participants_employee" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "risk_matrix_participants" ADD CONSTRAINT "FK_risk_matrix_participants_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "risk_matrix_review_triggers" ADD CONSTRAINT "FK_risk_matrix_review_triggers_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "risk_matrix_review_triggers" ADD CONSTRAINT "FK_risk_matrix_review_triggers_matrix" FOREIGN KEY ("matrix_id") REFERENCES "risk_matrices"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "risk_matrix_review_triggers" ADD CONSTRAINT "FK_risk_matrix_review_triggers_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "risk_matrix_review_triggers"`);
    await queryRunner.query(`DROP TABLE "risk_matrix_participants"`);
    await queryRunner.query(`DROP TABLE "risk_matrix_arl_evidence"`);
    await queryRunner.query(
      `DROP TYPE "risk_matrix_review_triggers_type_enum"`,
    );
    await queryRunner.query(`DROP TYPE "risk_matrix_participants_role_enum"`);
  }
}
