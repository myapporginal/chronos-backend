import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddHighRiskPensionPeriods1796170600000 implements MigrationInterface {
  name = 'AddHighRiskPensionPeriods1796170600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."sst_medical_provider_qualification_enum" AS ENUM('occupational_medicine_specialist', 'sst_specialist', 'authorized_territorial_exception')`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_evaluations" ADD "provider_qualification" "public"."sst_medical_provider_qualification_enum" NOT NULL DEFAULT 'sst_specialist'`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_evaluations" ALTER COLUMN "provider_qualification" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_evaluations" ADD "provider_department" character varying(80)`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_evaluations" ADD "provider_experience_months" smallint`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_evaluations" ADD "provider_health_authority_registration" character varying(120)`,
    );
    await queryRunner.query(`
      CREATE TABLE "social_security_high_risk_pension_periods" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "employee_id" uuid NOT NULL,
        "start_date" date NOT NULL,
        "end_date" date,
        "created_by" uuid NOT NULL,
        "updated_by" uuid NOT NULL,
        CONSTRAINT "CHK_high_risk_pension_dates" CHECK ("end_date" IS NULL OR "end_date" >= "start_date"),
        CONSTRAINT "PK_high_risk_pension_periods" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_high_risk_pension_company_employee" ON "social_security_high_risk_pension_periods" ("company_id", "employee_id", "start_date") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "social_security_high_risk_pension_periods" ADD CONSTRAINT "FK_high_risk_pension_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "social_security_high_risk_pension_periods" ADD CONSTRAINT "FK_high_risk_pension_employee" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "social_security_high_risk_pension_periods" ADD CONSTRAINT "FK_high_risk_pension_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "social_security_high_risk_pension_periods" ADD CONSTRAINT "FK_high_risk_pension_updater" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TABLE "social_security_high_risk_pension_periods"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_evaluations" DROP COLUMN "provider_health_authority_registration"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_evaluations" DROP COLUMN "provider_experience_months"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_evaluations" DROP COLUMN "provider_department"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_medical_evaluations" DROP COLUMN "provider_qualification"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."sst_medical_provider_qualification_enum"`,
    );
  }
}
