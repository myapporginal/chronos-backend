import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddWorkerAffiliationProfile1778352000000 implements MigrationInterface {
  name = 'AddWorkerAffiliationProfile1778352000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."employees_worker_type_enum" AS ENUM('employee', 'contractor')`,
    );
    await queryRunner.query(
      `ALTER TABLE "employees" ADD "worker_type" "public"."employees_worker_type_enum" NOT NULL DEFAULT 'employee'`,
    );
    await queryRunner.query(
      `ALTER TABLE "employees" ALTER COLUMN "worker_type" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TABLE "employees" ADD "email" character varying(255)`,
    );
    await queryRunner.query(
      `ALTER TABLE "employees" ADD "phone" character varying(30)`,
    );
    await queryRunner.query(
      `ALTER TABLE "employees" ADD "eps_name" character varying(120)`,
    );
    await queryRunner.query(
      `ALTER TABLE "employees" ADD "afp_name" character varying(120)`,
    );
    await queryRunner.query(
      `ALTER TABLE "employees" ADD "arl_name" character varying(120)`,
    );
    await queryRunner.query(
      `ALTER TABLE "employees" ADD "affiliation_checked_at" date`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_employees_document_number" ON "employees" ("document_number")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."IDX_employees_document_number"`,
    );
    await queryRunner.query(
      `ALTER TABLE "employees" DROP COLUMN "affiliation_checked_at"`,
    );
    await queryRunner.query(`ALTER TABLE "employees" DROP COLUMN "arl_name"`);
    await queryRunner.query(`ALTER TABLE "employees" DROP COLUMN "afp_name"`);
    await queryRunner.query(`ALTER TABLE "employees" DROP COLUMN "eps_name"`);
    await queryRunner.query(`ALTER TABLE "employees" DROP COLUMN "phone"`);
    await queryRunner.query(`ALTER TABLE "employees" DROP COLUMN "email"`);
    await queryRunner.query(
      `ALTER TABLE "employees" DROP COLUMN "worker_type"`,
    );
    await queryRunner.query(`DROP TYPE "public"."employees_worker_type_enum"`);
  }
}
