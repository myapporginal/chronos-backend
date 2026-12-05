import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCopasstOperations1796174800000 implements MigrationInterface {
  name = 'AddCopasstOperations1796174800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."evidence_links_target_type_enum" ADD VALUE IF NOT EXISTS 'copasst_commitment'`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."copasst_meetings_type_enum" AS ENUM('ordinary', 'extraordinary')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."copasst_meetings_status_enum" AS ENUM('scheduled', 'held', 'cancelled')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."copasst_meetings_quorum_rule_enum" AS ENUM('first_call', 'second_call')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."copasst_commitments_status_enum" AS ENUM('open', 'in_progress', 'completed', 'cancelled')`,
    );
    await queryRunner.query(`
      CREATE TABLE "copasst_meetings" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "period_id" uuid NOT NULL,
        "type" "public"."copasst_meetings_type_enum" NOT NULL,
        "scheduled_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "location" character varying(180) NOT NULL,
        "reason" character varying(1000),
        "status" "public"."copasst_meetings_status_enum" NOT NULL,
        "attendees" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "quorum_rule" "public"."copasst_meetings_quorum_rule_enum",
        "quorum_checked_at" TIMESTAMP WITH TIME ZONE,
        "held_at" TIMESTAMP WITH TIME ZONE,
        "created_by" uuid NOT NULL,
        CONSTRAINT "UQ_copasst_meeting_period_scheduled" UNIQUE ("period_id", "scheduled_at"),
        CONSTRAINT "PK_copasst_meetings" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "copasst_meeting_minutes" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "meeting_id" uuid NOT NULL,
        "version" smallint NOT NULL,
        "agenda" text NOT NULL,
        "discussion" text NOT NULL,
        "decisions" text NOT NULL,
        "created_by" uuid NOT NULL,
        CONSTRAINT "UQ_copasst_meeting_minute_version" UNIQUE ("meeting_id", "version"),
        CONSTRAINT "PK_copasst_meeting_minutes" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "copasst_commitments" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "meeting_id" uuid NOT NULL,
        "description" character varying(1000) NOT NULL,
        "responsible_name" character varying(180) NOT NULL,
        "due_on" date NOT NULL,
        "status" "public"."copasst_commitments_status_enum" NOT NULL,
        "last_followed_on" date,
        "follow_ups" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "created_by" uuid NOT NULL,
        CONSTRAINT "PK_copasst_commitments" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "copasst_trainings" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "period_id" uuid NOT NULL,
        "topic" character varying(240) NOT NULL,
        "provider" character varying(180) NOT NULL,
        "completed_on" date NOT NULL,
        "duration_minutes" integer NOT NULL,
        "attendee_member_ids" uuid array NOT NULL,
        "notes" character varying(1000),
        "created_by" uuid NOT NULL,
        CONSTRAINT "CHK_copasst_training_duration" CHECK ("duration_minutes" > 0),
        CONSTRAINT "PK_copasst_trainings" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "copasst_reports" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "period_id" uuid NOT NULL,
        "title" character varying(240) NOT NULL,
        "period_from" date NOT NULL,
        "period_to" date NOT NULL,
        "issued_on" date NOT NULL,
        "summary" text NOT NULL,
        "recommendations" text NOT NULL,
        "created_by" uuid NOT NULL,
        CONSTRAINT "CHK_copasst_report_period" CHECK ("period_to" >= "period_from"),
        CONSTRAINT "PK_copasst_reports" PRIMARY KEY ("id")
      )
    `);
    for (const table of [
      'copasst_meetings',
      'copasst_trainings',
      'copasst_reports',
    ]) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ADD CONSTRAINT "FK_${table}_period" FOREIGN KEY ("period_id") REFERENCES "copasst_periods"("id") ON DELETE CASCADE`,
      );
    }
    for (const table of [
      'copasst_meetings',
      'copasst_meeting_minutes',
      'copasst_commitments',
      'copasst_trainings',
      'copasst_reports',
    ]) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ADD CONSTRAINT "FK_${table}_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
      );
    }
    await queryRunner.query(
      `ALTER TABLE "copasst_meeting_minutes" ADD CONSTRAINT "FK_copasst_meeting_minutes_meeting" FOREIGN KEY ("meeting_id") REFERENCES "copasst_meetings"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "copasst_commitments" ADD CONSTRAINT "FK_copasst_commitments_meeting" FOREIGN KEY ("meeting_id") REFERENCES "copasst_meetings"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_copasst_meetings_period" ON "copasst_meetings" ("period_id", "scheduled_at") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_copasst_commitments_due" ON "copasst_commitments" ("due_on", "status") WHERE "deleted_at" IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "evidence_links" WHERE "target_type" = 'copasst_commitment'`,
    );
    await queryRunner.query(`DROP TABLE "copasst_reports"`);
    await queryRunner.query(`DROP TABLE "copasst_trainings"`);
    await queryRunner.query(`DROP TABLE "copasst_commitments"`);
    await queryRunner.query(`DROP TABLE "copasst_meeting_minutes"`);
    await queryRunner.query(`DROP TABLE "copasst_meetings"`);
    await queryRunner.query(
      `DROP TYPE "public"."copasst_commitments_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."copasst_meetings_quorum_rule_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."copasst_meetings_status_enum"`,
    );
    await queryRunner.query(`DROP TYPE "public"."copasst_meetings_type_enum"`);
    await queryRunner.query(
      `ALTER TYPE "public"."evidence_links_target_type_enum" RENAME TO "evidence_links_target_type_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."evidence_links_target_type_enum" AS ENUM('responsible_sst', 'social_security_payroll', 'annual_plan_activity', 'medical_evaluation', 'risk_matrix_arl', 'control_measure', 'standard', 'work_event_report', 'investigation_action', 'copasst_period')`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_links" ALTER COLUMN "target_type" TYPE "public"."evidence_links_target_type_enum" USING "target_type"::text::"public"."evidence_links_target_type_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."evidence_links_target_type_enum_old"`,
    );
  }
}
