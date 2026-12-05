import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddWorkplaceCoexistenceOperations1796175000000 implements MigrationInterface {
  name = 'AddWorkplaceCoexistenceOperations1796175000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."coexistence_meetings_type_enum" AS ENUM('ordinary', 'extraordinary')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."coexistence_meetings_status_enum" AS ENUM('scheduled', 'held', 'cancelled')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."coexistence_commitments_status_enum" AS ENUM('open', 'in_progress', 'completed', 'cancelled')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."coexistence_aggregate_reports_cadence_enum" AS ENUM('quarterly', 'annual')`,
    );
    await queryRunner.query(
      `ALTER TABLE "coexistence_periods" ADD "president_member_id" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "coexistence_periods" ADD "secretary_member_id" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "coexistence_periods" ADD "regulation_adopted_on" date`,
    );
    await queryRunner.query(`
      CREATE TABLE "coexistence_meetings" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "period_id" uuid NOT NULL,
        "type" "public"."coexistence_meetings_type_enum" NOT NULL,
        "scheduled_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "location" character varying(180) NOT NULL,
        "confidential_activation" boolean NOT NULL DEFAULT false,
        "status" "public"."coexistence_meetings_status_enum" NOT NULL,
        "attendees" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "quorum_required" smallint,
        "quorum_present" smallint,
        "quorum_met" boolean,
        "quorum_checked_at" TIMESTAMP WITH TIME ZONE,
        "held_at" TIMESTAMP WITH TIME ZONE,
        "created_by" uuid NOT NULL,
        CONSTRAINT "UQ_coexistence_meeting_period_scheduled" UNIQUE ("period_id", "scheduled_at"),
        CONSTRAINT "CHK_coexistence_extraordinary_activation" CHECK (
          ("type" = 'ordinary' AND "confidential_activation" = false) OR
          ("type" = 'extraordinary' AND "confidential_activation" = true)
        ),
        CONSTRAINT "CHK_coexistence_quorum_counts" CHECK (
          ("quorum_required" IS NULL AND "quorum_present" IS NULL AND "quorum_met" IS NULL) OR
          ("quorum_required" > 0 AND "quorum_present" >= 0 AND "quorum_present" <= "quorum_required" * 2 AND "quorum_met" IS NOT NULL)
        ),
        CONSTRAINT "PK_coexistence_meetings" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "coexistence_meeting_minutes" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "meeting_id" uuid NOT NULL,
        "version" smallint NOT NULL,
        "categories" character varying array NOT NULL,
        "administrative_decisions" text,
        "institutional_recommendations" text,
        "privacy_attested" boolean NOT NULL,
        "created_by" uuid NOT NULL,
        CONSTRAINT "UQ_coexistence_meeting_minute_version" UNIQUE ("meeting_id", "version"),
        CONSTRAINT "CHK_coexistence_minute_privacy" CHECK ("privacy_attested" = true),
        CONSTRAINT "PK_coexistence_meeting_minutes" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "coexistence_commitments" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "meeting_id" uuid NOT NULL,
        "description" character varying(1000) NOT NULL,
        "responsible_area" character varying(180) NOT NULL,
        "due_on" date NOT NULL,
        "status" "public"."coexistence_commitments_status_enum" NOT NULL,
        "last_followed_on" date,
        "follow_ups" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "created_by" uuid NOT NULL,
        CONSTRAINT "PK_coexistence_commitments" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "coexistence_trainings" (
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
        "created_by" uuid NOT NULL,
        CONSTRAINT "CHK_coexistence_training_duration" CHECK ("duration_minutes" > 0),
        CONSTRAINT "PK_coexistence_trainings" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "coexistence_aggregate_reports" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "period_id" uuid NOT NULL,
        "cadence" "public"."coexistence_aggregate_reports_cadence_enum" NOT NULL,
        "year" smallint NOT NULL,
        "quarter" smallint,
        "period_from" date NOT NULL,
        "period_to" date NOT NULL,
        "issued_on" date NOT NULL,
        "ordinary_meetings" integer NOT NULL,
        "extraordinary_meetings" integer NOT NULL,
        "processes_received" integer NOT NULL,
        "processes_closed" integer NOT NULL,
        "processes_referred" integer NOT NULL,
        "processes_open_at_close" integer NOT NULL,
        "processes_over_65_days" integer NOT NULL,
        "institutional_recommendations" text NOT NULL,
        "privacy_attested" boolean NOT NULL,
        "created_by" uuid NOT NULL,
        CONSTRAINT "UQ_coexistence_report_period_cadence_year_quarter" UNIQUE NULLS NOT DISTINCT ("period_id", "cadence", "year", "quarter"),
        CONSTRAINT "CHK_coexistence_report_period" CHECK ("period_from" <= "period_to" AND "issued_on" >= "period_to"),
        CONSTRAINT "CHK_coexistence_report_quarter" CHECK (("cadence" = 'quarterly' AND "quarter" BETWEEN 1 AND 4) OR ("cadence" = 'annual' AND "quarter" IS NULL)),
        CONSTRAINT "CHK_coexistence_report_counts" CHECK ("ordinary_meetings" >= 0 AND "extraordinary_meetings" >= 0 AND "processes_received" >= 0 AND "processes_closed" >= 0 AND "processes_referred" >= 0 AND "processes_open_at_close" >= 0 AND "processes_over_65_days" >= 0),
        CONSTRAINT "CHK_coexistence_report_privacy" CHECK ("privacy_attested" = true),
        CONSTRAINT "PK_coexistence_aggregate_reports" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `ALTER TABLE "coexistence_periods" ADD CONSTRAINT "FK_coexistence_period_president" FOREIGN KEY ("president_member_id") REFERENCES "coexistence_members"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "coexistence_periods" ADD CONSTRAINT "FK_coexistence_period_secretary" FOREIGN KEY ("secretary_member_id") REFERENCES "coexistence_members"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "coexistence_meetings" ADD CONSTRAINT "FK_coexistence_meeting_period" FOREIGN KEY ("period_id") REFERENCES "coexistence_periods"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "coexistence_meeting_minutes" ADD CONSTRAINT "FK_coexistence_minute_meeting" FOREIGN KEY ("meeting_id") REFERENCES "coexistence_meetings"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "coexistence_commitments" ADD CONSTRAINT "FK_coexistence_commitment_meeting" FOREIGN KEY ("meeting_id") REFERENCES "coexistence_meetings"("id") ON DELETE CASCADE`,
    );
    for (const table of [
      'coexistence_meetings',
      'coexistence_meeting_minutes',
      'coexistence_commitments',
      'coexistence_trainings',
      'coexistence_aggregate_reports',
    ]) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ADD CONSTRAINT "FK_${table}_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
      );
    }
    for (const table of [
      'coexistence_trainings',
      'coexistence_aggregate_reports',
    ]) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ADD CONSTRAINT "FK_${table}_period" FOREIGN KEY ("period_id") REFERENCES "coexistence_periods"("id") ON DELETE CASCADE`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "coexistence_aggregate_reports"`);
    await queryRunner.query(`DROP TABLE "coexistence_trainings"`);
    await queryRunner.query(`DROP TABLE "coexistence_commitments"`);
    await queryRunner.query(`DROP TABLE "coexistence_meeting_minutes"`);
    await queryRunner.query(`DROP TABLE "coexistence_meetings"`);
    await queryRunner.query(
      `ALTER TABLE "coexistence_periods" DROP CONSTRAINT "FK_coexistence_period_secretary"`,
    );
    await queryRunner.query(
      `ALTER TABLE "coexistence_periods" DROP CONSTRAINT "FK_coexistence_period_president"`,
    );
    await queryRunner.query(
      `ALTER TABLE "coexistence_periods" DROP COLUMN "regulation_adopted_on"`,
    );
    await queryRunner.query(
      `ALTER TABLE "coexistence_periods" DROP COLUMN "secretary_member_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "coexistence_periods" DROP COLUMN "president_member_id"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."coexistence_aggregate_reports_cadence_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."coexistence_commitments_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."coexistence_meetings_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."coexistence_meetings_type_enum"`,
    );
  }
}
