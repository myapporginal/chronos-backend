import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddStandardResponsibilities1796176300000 implements MigrationInterface {
  name = 'AddStandardResponsibilities1796176300000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" ADD "responsible_employee_id" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" ADD "responsible_name_snapshot" character varying(201)`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" ADD "responsibility_collaborators" jsonb NOT NULL DEFAULT '[]'::jsonb`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" ADD "responsibility_updated_at" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" ADD "responsibility_updated_by" uuid`,
    );
    await queryRunner.query(`
      CREATE TABLE "standard_responsibility_history" (
        "id" uuid NOT NULL,
        "assessment_id" uuid NOT NULL,
        "cycle_id" uuid NOT NULL,
        "company_id" uuid NOT NULL,
        "standard_code" character varying(16) NOT NULL,
        "previous_primary_employee_id" uuid,
        "previous_primary_name" character varying(201),
        "new_primary_employee_id" uuid NOT NULL,
        "new_primary_name" character varying(201) NOT NULL,
        "previous_collaborators" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "new_collaborators" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "changed_by" uuid NOT NULL,
        "changed_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_standard_responsibility_history" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_standard_responsibility_history_assessment" ON "standard_responsibility_history" ("assessment_id", "changed_at")`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" ADD CONSTRAINT "FK_standard_assessments_responsible" FOREIGN KEY ("responsible_employee_id") REFERENCES "employees"("id") ON DELETE SET NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" ADD CONSTRAINT "FK_standard_assessments_responsibility_updater" FOREIGN KEY ("responsibility_updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_responsibility_history" ADD CONSTRAINT "FK_standard_responsibility_history_assessment" FOREIGN KEY ("assessment_id") REFERENCES "standard_assessments"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_responsibility_history" ADD CONSTRAINT "FK_standard_responsibility_history_cycle" FOREIGN KEY ("cycle_id") REFERENCES "compliance_cycles"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_responsibility_history" ADD CONSTRAINT "FK_standard_responsibility_history_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_responsibility_history" ADD CONSTRAINT "FK_standard_responsibility_history_actor" FOREIGN KEY ("changed_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "standard_responsibility_history" DROP CONSTRAINT "FK_standard_responsibility_history_actor"`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_responsibility_history" DROP CONSTRAINT "FK_standard_responsibility_history_company"`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_responsibility_history" DROP CONSTRAINT "FK_standard_responsibility_history_cycle"`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_responsibility_history" DROP CONSTRAINT "FK_standard_responsibility_history_assessment"`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" DROP CONSTRAINT "FK_standard_assessments_responsibility_updater"`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" DROP CONSTRAINT "FK_standard_assessments_responsible"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_standard_responsibility_history_assessment"`,
    );
    await queryRunner.query(`DROP TABLE "standard_responsibility_history"`);
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" DROP COLUMN "responsibility_updated_by"`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" DROP COLUMN "responsibility_updated_at"`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" DROP COLUMN "responsibility_collaborators"`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" DROP COLUMN "responsible_name_snapshot"`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" DROP COLUMN "responsible_employee_id"`,
    );
  }
}
