import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCopasstElection1796174700000 implements MigrationInterface {
  name = 'AddCopasstElection1796174700000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."evidence_links_target_type_enum" ADD VALUE IF NOT EXISTS 'copasst_period'`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."copasst_periods_scope_type_enum" AS ENUM('company', 'work_centers')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."copasst_periods_election_mode_enum" AS ENUM('managed', 'external')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."copasst_periods_status_enum" AS ENUM('draft', 'call_open', 'voting_open', 'scrutiny', 'formed')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."copasst_members_representation_enum" AS ENUM('employer', 'workers')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."copasst_members_seat_type_enum" AS ENUM('principal', 'substitute')`,
    );
    await queryRunner.query(`
      CREATE TABLE "copasst_periods" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "name" character varying(180) NOT NULL,
        "scope_type" "public"."copasst_periods_scope_type_enum" NOT NULL,
        "scope_work_center_ids" uuid array NOT NULL DEFAULT '{}',
        "election_mode" "public"."copasst_periods_election_mode_enum" NOT NULL,
        "status" "public"."copasst_periods_status_enum" NOT NULL DEFAULT 'draft',
        "term_starts_on" date NOT NULL,
        "term_ends_on" date NOT NULL,
        "headcount_snapshot" integer,
        "seats_per_representation" smallint,
        "call_opens_at" TIMESTAMP WITH TIME ZONE,
        "call_closes_at" TIMESTAMP WITH TIME ZONE,
        "voting_opens_at" TIMESTAMP WITH TIME ZONE,
        "voting_closes_at" TIMESTAMP WITH TIME ZONE,
        "scrutiny_recorded_at" TIMESTAMP WITH TIME ZONE,
        "formed_at" TIMESTAMP WITH TIME ZONE,
        "created_by" uuid NOT NULL,
        CONSTRAINT "PK_copasst_periods" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "copasst_electors" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "period_id" uuid NOT NULL,
        "employee_id" uuid NOT NULL,
        "full_name_snapshot" character varying(180) NOT NULL,
        "work_center_id_snapshot" uuid NOT NULL,
        "token_hash" character varying(64),
        "token_expires_at" TIMESTAMP WITH TIME ZONE,
        "voted_at" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "UQ_copasst_electors_period_employee" UNIQUE ("period_id", "employee_id"),
        CONSTRAINT "UQ_copasst_electors_token" UNIQUE ("token_hash"),
        CONSTRAINT "PK_copasst_electors" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "copasst_candidates" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "period_id" uuid NOT NULL,
        "employee_id" uuid NOT NULL,
        "full_name_snapshot" character varying(180) NOT NULL,
        "work_center_id_snapshot" uuid NOT NULL,
        "external_vote_count" integer,
        CONSTRAINT "UQ_copasst_candidates_period_employee" UNIQUE ("period_id", "employee_id"),
        CONSTRAINT "CHK_copasst_candidate_votes" CHECK ("external_vote_count" IS NULL OR "external_vote_count" >= 0),
        CONSTRAINT "PK_copasst_candidates" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "copasst_ballots" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "period_id" uuid NOT NULL,
        "candidate_id" uuid NOT NULL,
        "ballot_key" uuid NOT NULL,
        "cast_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        CONSTRAINT "UQ_copasst_ballot_choice" UNIQUE ("ballot_key", "candidate_id"),
        CONSTRAINT "PK_copasst_ballots" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "copasst_members" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "period_id" uuid NOT NULL,
        "employee_id" uuid NOT NULL,
        "full_name_snapshot" character varying(180) NOT NULL,
        "representation" "public"."copasst_members_representation_enum" NOT NULL,
        "seat_type" "public"."copasst_members_seat_type_enum" NOT NULL,
        "seat_order" smallint NOT NULL,
        CONSTRAINT "UQ_copasst_member_employee" UNIQUE ("period_id", "employee_id"),
        CONSTRAINT "UQ_copasst_member_seat" UNIQUE ("period_id", "representation", "seat_type", "seat_order"),
        CONSTRAINT "PK_copasst_members" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `ALTER TABLE "copasst_periods" ADD CONSTRAINT "FK_copasst_periods_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "copasst_periods" ADD CONSTRAINT "FK_copasst_periods_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    for (const table of [
      'copasst_electors',
      'copasst_candidates',
      'copasst_ballots',
      'copasst_members',
    ]) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ADD CONSTRAINT "FK_${table}_period" FOREIGN KEY ("period_id") REFERENCES "copasst_periods"("id") ON DELETE CASCADE`,
      );
    }
    await queryRunner.query(
      `ALTER TABLE "copasst_electors" ADD CONSTRAINT "FK_copasst_electors_employee" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "copasst_candidates" ADD CONSTRAINT "FK_copasst_candidates_employee" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "copasst_members" ADD CONSTRAINT "FK_copasst_members_employee" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "copasst_ballots" ADD CONSTRAINT "FK_copasst_ballots_candidate" FOREIGN KEY ("candidate_id") REFERENCES "copasst_candidates"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_copasst_periods_company" ON "copasst_periods" ("company_id", "term_starts_on" DESC) WHERE "deleted_at" IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "evidence_links" WHERE "target_type" = 'copasst_period'`,
    );
    await queryRunner.query(`DROP TABLE "copasst_members"`);
    await queryRunner.query(`DROP TABLE "copasst_ballots"`);
    await queryRunner.query(`DROP TABLE "copasst_candidates"`);
    await queryRunner.query(`DROP TABLE "copasst_electors"`);
    await queryRunner.query(`DROP TABLE "copasst_periods"`);
    await queryRunner.query(
      `DROP TYPE "public"."copasst_members_seat_type_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."copasst_members_representation_enum"`,
    );
    await queryRunner.query(`DROP TYPE "public"."copasst_periods_status_enum"`);
    await queryRunner.query(
      `DROP TYPE "public"."copasst_periods_election_mode_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."copasst_periods_scope_type_enum"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."evidence_links_target_type_enum" RENAME TO "evidence_links_target_type_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."evidence_links_target_type_enum" AS ENUM('responsible_sst', 'social_security_payroll', 'annual_plan_activity', 'medical_evaluation', 'risk_matrix_arl', 'control_measure', 'standard', 'work_event_report', 'investigation_action')`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_links" ALTER COLUMN "target_type" TYPE "public"."evidence_links_target_type_enum" USING "target_type"::text::"public"."evidence_links_target_type_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."evidence_links_target_type_enum_old"`,
    );
  }
}
