import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEmergencyBrigadeReadiness1796176200000 implements MigrationInterface {
  name = 'AddEmergencyBrigadeReadiness1796176200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."sst_training_participants_evaluation_result_enum" AS ENUM('pending', 'passed', 'failed')`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_training_participants" ADD "evaluation_result" "public"."sst_training_participants_evaluation_result_enum" NOT NULL DEFAULT 'pending'`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_training_participants" ADD "evaluated_at" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_training_participants" ADD "evaluated_by" uuid`,
    );
    await queryRunner.query(`
      CREATE TABLE "emergency_brigade_readiness_profiles" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "brigade_version_id" uuid NOT NULL,
        "requirements" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "updated_by" uuid NOT NULL,
        CONSTRAINT "PK_emergency_brigade_readiness_profiles" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_emergency_brigade_readiness_profile_version"
      ON "emergency_brigade_readiness_profiles" ("brigade_version_id")
      WHERE "deleted_at" IS NULL
    `);
    await queryRunner.query(
      `ALTER TABLE "sst_training_participants" ADD CONSTRAINT "FK_training_participant_evaluator" FOREIGN KEY ("evaluated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "emergency_brigade_readiness_profiles" ADD CONSTRAINT "FK_brigade_readiness_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "emergency_brigade_readiness_profiles" ADD CONSTRAINT "FK_brigade_readiness_version" FOREIGN KEY ("brigade_version_id") REFERENCES "emergency_brigade_versions"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "emergency_brigade_readiness_profiles" ADD CONSTRAINT "FK_brigade_readiness_updater" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "emergency_brigade_readiness_profiles" DROP CONSTRAINT "FK_brigade_readiness_updater"`,
    );
    await queryRunner.query(
      `ALTER TABLE "emergency_brigade_readiness_profiles" DROP CONSTRAINT "FK_brigade_readiness_version"`,
    );
    await queryRunner.query(
      `ALTER TABLE "emergency_brigade_readiness_profiles" DROP CONSTRAINT "FK_brigade_readiness_company"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_training_participants" DROP CONSTRAINT "FK_training_participant_evaluator"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."UQ_emergency_brigade_readiness_profile_version"`,
    );
    await queryRunner.query(
      `DROP TABLE "emergency_brigade_readiness_profiles"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_training_participants" DROP COLUMN "evaluated_by"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_training_participants" DROP COLUMN "evaluated_at"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_training_participants" DROP COLUMN "evaluation_result"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."sst_training_participants_evaluation_result_enum"`,
    );
  }
}
