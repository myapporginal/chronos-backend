import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSocialSecurityPayrollEvidence1778438400000 implements MigrationInterface {
  name = 'AddSocialSecurityPayrollEvidence1778438400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."social_security_payroll_evidence_evidence_type_enum" AS ENUM('company_payroll', 'contractor_support')`,
    );
    await queryRunner.query(`
      CREATE TABLE "social_security_payroll_evidence" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "period" date NOT NULL,
        "evidence_type" "public"."social_security_payroll_evidence_evidence_type_enum" NOT NULL,
        "employee_id" uuid,
        "original_name" character varying(255) NOT NULL,
        "storage_key" character varying(500) NOT NULL,
        "mime_type" character varying(100) NOT NULL,
        "size_bytes" integer NOT NULL,
        "version" smallint NOT NULL,
        "is_current" boolean NOT NULL DEFAULT true,
        "uploaded_by" uuid NOT NULL,
        CONSTRAINT "CHK_payroll_evidence_target" CHECK (
          ("evidence_type" = 'company_payroll' AND "employee_id" IS NULL) OR
          ("evidence_type" = 'contractor_support' AND "employee_id" IS NOT NULL)
        ),
        CONSTRAINT "PK_social_security_payroll_evidence" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_payroll_evidence_company_period" ON "social_security_payroll_evidence" ("company_id", "period")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_payroll_evidence_current" ON "social_security_payroll_evidence" ("company_id", "period", "evidence_type", COALESCE("employee_id", '00000000-0000-0000-0000-000000000000'::uuid)) WHERE "is_current" = true AND "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_payroll_evidence_version" ON "social_security_payroll_evidence" ("company_id", "period", "evidence_type", COALESCE("employee_id", '00000000-0000-0000-0000-000000000000'::uuid), "version")`,
    );
    await queryRunner.query(
      `ALTER TABLE "social_security_payroll_evidence" ADD CONSTRAINT "FK_payroll_evidence_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "social_security_payroll_evidence" ADD CONSTRAINT "FK_payroll_evidence_employee" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "social_security_payroll_evidence" ADD CONSTRAINT "FK_payroll_evidence_uploader" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "social_security_payroll_evidence" DROP CONSTRAINT "FK_payroll_evidence_uploader"`,
    );
    await queryRunner.query(
      `ALTER TABLE "social_security_payroll_evidence" DROP CONSTRAINT "FK_payroll_evidence_employee"`,
    );
    await queryRunner.query(
      `ALTER TABLE "social_security_payroll_evidence" DROP CONSTRAINT "FK_payroll_evidence_company"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_payroll_evidence_version"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_payroll_evidence_current"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_payroll_evidence_company_period"`,
    );
    await queryRunner.query(`DROP TABLE "social_security_payroll_evidence"`);
    await queryRunner.query(
      `DROP TYPE "public"."social_security_payroll_evidence_evidence_type_enum"`,
    );
  }
}
