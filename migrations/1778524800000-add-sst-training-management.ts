import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSstTrainingManagement1778524800000 implements MigrationInterface {
  name = 'AddSstTrainingManagement1778524800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."sst_trainings_modality_enum" AS ENUM('onsite', 'virtual', 'hybrid')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."sst_trainings_status_enum" AS ENUM('scheduled', 'completed', 'cancelled')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."sst_training_participants_attendance_method_enum" AS ENUM('public_link', 'manual')`,
    );
    await queryRunner.query(`
      CREATE TABLE "sst_trainings" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "title" character varying(180) NOT NULL,
        "objective" text NOT NULL,
        "scheduled_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "duration_minutes" smallint NOT NULL,
        "modality" "public"."sst_trainings_modality_enum" NOT NULL,
        "location" character varying(180),
        "facilitator" character varying(180) NOT NULL,
        "status" "public"."sst_trainings_status_enum" NOT NULL DEFAULT 'scheduled',
        "completed_at" TIMESTAMP WITH TIME ZONE,
        "created_by" uuid NOT NULL,
        CONSTRAINT "CHK_sst_training_duration" CHECK ("duration_minutes" BETWEEN 15 AND 480),
        CONSTRAINT "PK_sst_trainings" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "sst_training_participants" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "training_id" uuid NOT NULL,
        "employee_id" uuid NOT NULL,
        "attended_at" TIMESTAMP WITH TIME ZONE,
        "attendance_method" "public"."sst_training_participants_attendance_method_enum",
        "confirmed_by" uuid,
        "confirmation_statement" text,
        CONSTRAINT "CHK_training_attendance_fields" CHECK (
          ("attended_at" IS NULL AND "attendance_method" IS NULL AND "confirmation_statement" IS NULL) OR
          ("attended_at" IS NOT NULL AND "attendance_method" IS NOT NULL AND "confirmation_statement" IS NOT NULL)
        ),
        CONSTRAINT "PK_sst_training_participants" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "sst_training_attendance_links" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "training_id" uuid NOT NULL,
        "token_hash" character(64) NOT NULL,
        "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "revoked_at" TIMESTAMP WITH TIME ZONE,
        "created_by" uuid NOT NULL,
        CONSTRAINT "UQ_training_attendance_token_hash" UNIQUE ("token_hash"),
        CONSTRAINT "PK_sst_training_attendance_links" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "sst_training_risks" (
        "training_id" uuid NOT NULL,
        "risk_assessment_id" uuid NOT NULL,
        CONSTRAINT "PK_sst_training_risks" PRIMARY KEY ("training_id", "risk_assessment_id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_sst_trainings_company_date" ON "sst_trainings" ("company_id", "scheduled_at")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_training_participant_active" ON "sst_training_participants" ("training_id", "employee_id") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_training_active_link" ON "sst_training_attendance_links" ("training_id") WHERE "revoked_at" IS NULL AND "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_sst_training_risks_training" ON "sst_training_risks" ("training_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_sst_training_risks_risk" ON "sst_training_risks" ("risk_assessment_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_trainings" ADD CONSTRAINT "FK_sst_training_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_trainings" ADD CONSTRAINT "FK_sst_training_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_training_participants" ADD CONSTRAINT "FK_training_participant_training" FOREIGN KEY ("training_id") REFERENCES "sst_trainings"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_training_participants" ADD CONSTRAINT "FK_training_participant_employee" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_training_participants" ADD CONSTRAINT "FK_training_participant_confirmer" FOREIGN KEY ("confirmed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_training_attendance_links" ADD CONSTRAINT "FK_training_link_training" FOREIGN KEY ("training_id") REFERENCES "sst_trainings"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_training_attendance_links" ADD CONSTRAINT "FK_training_link_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_training_risks" ADD CONSTRAINT "FK_training_risk_training" FOREIGN KEY ("training_id") REFERENCES "sst_trainings"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_training_risks" ADD CONSTRAINT "FK_training_risk_assessment" FOREIGN KEY ("risk_assessment_id") REFERENCES "risk_assessments"("id") ON DELETE RESTRICT ON UPDATE CASCADE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "sst_training_risks" DROP CONSTRAINT "FK_training_risk_assessment"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_training_risks" DROP CONSTRAINT "FK_training_risk_training"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_training_attendance_links" DROP CONSTRAINT "FK_training_link_creator"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_training_attendance_links" DROP CONSTRAINT "FK_training_link_training"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_training_participants" DROP CONSTRAINT "FK_training_participant_confirmer"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_training_participants" DROP CONSTRAINT "FK_training_participant_employee"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_training_participants" DROP CONSTRAINT "FK_training_participant_training"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_trainings" DROP CONSTRAINT "FK_sst_training_creator"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sst_trainings" DROP CONSTRAINT "FK_sst_training_company"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_sst_training_risks_risk"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_sst_training_risks_training"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_training_active_link"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_training_participant_active"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_sst_trainings_company_date"`,
    );
    await queryRunner.query(`DROP TABLE "sst_training_risks"`);
    await queryRunner.query(`DROP TABLE "sst_training_attendance_links"`);
    await queryRunner.query(`DROP TABLE "sst_training_participants"`);
    await queryRunner.query(`DROP TABLE "sst_trainings"`);
    await queryRunner.query(
      `DROP TYPE "public"."sst_training_participants_attendance_method_enum"`,
    );
    await queryRunner.query(`DROP TYPE "public"."sst_trainings_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."sst_trainings_modality_enum"`);
  }
}
