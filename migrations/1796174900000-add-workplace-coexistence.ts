import { MigrationInterface, QueryRunner } from 'typeorm';

const COMPANY_ADMIN_ROLE_ID = '55c2cd14-fa96-464b-a2c9-d2e193cda5cc';
const VIEW_PERMISSION_ID = '78f2ab5e-0d76-4cc4-b107-5e6d7ee90a01';
const SAVE_PERMISSION_ID = '78f2ab5e-0d76-4cc4-b107-5e6d7ee90a02';

export class AddWorkplaceCoexistence1796174900000 implements MigrationInterface {
  name = 'AddWorkplaceCoexistence1796174900000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."evidence_links_target_type_enum" ADD VALUE IF NOT EXISTS 'coexistence_period'`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."coexistence_periods_scope_type_enum" AS ENUM('central', 'work_center')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."coexistence_periods_election_mode_enum" AS ENUM('managed', 'external')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."coexistence_periods_status_enum" AS ENUM('draft', 'call_open', 'voting_open', 'scrutiny', 'formed')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."coexistence_members_representation_enum" AS ENUM('employer', 'workers')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."coexistence_members_seat_type_enum" AS ENUM('principal', 'substitute')`,
    );
    await queryRunner.query(`
      CREATE TABLE "coexistence_periods" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "name" character varying(180) NOT NULL,
        "scope_type" "public"."coexistence_periods_scope_type_enum" NOT NULL,
        "work_center_id" uuid,
        "election_mode" "public"."coexistence_periods_election_mode_enum" NOT NULL,
        "status" "public"."coexistence_periods_status_enum" NOT NULL,
        "term_starts_on" date NOT NULL,
        "term_ends_on" date NOT NULL,
        "headcount_snapshot" integer,
        "principal_seats_per_representation" smallint,
        "substitute_seats_per_representation" smallint,
        "manual_composition_acknowledged_at" TIMESTAMP WITH TIME ZONE,
        "manual_composition_acknowledged_by" uuid,
        "call_opens_at" TIMESTAMP WITH TIME ZONE,
        "call_closes_at" TIMESTAMP WITH TIME ZONE,
        "voting_opens_at" TIMESTAMP WITH TIME ZONE,
        "voting_closes_at" TIMESTAMP WITH TIME ZONE,
        "scrutiny_recorded_at" TIMESTAMP WITH TIME ZONE,
        "formed_at" TIMESTAMP WITH TIME ZONE,
        "created_by" uuid NOT NULL,
        CONSTRAINT "CHK_coexistence_period_scope" CHECK (
          ("scope_type" = 'central' AND "work_center_id" IS NULL) OR
          ("scope_type" = 'work_center' AND "work_center_id" IS NOT NULL)
        ),
        CONSTRAINT "CHK_coexistence_period_seats" CHECK (
          ("principal_seats_per_representation" IS NULL AND "substitute_seats_per_representation" IS NULL) OR
          ("principal_seats_per_representation" BETWEEN 1 AND 4 AND "substitute_seats_per_representation" BETWEEN 0 AND 4)
        ),
        CONSTRAINT "PK_coexistence_periods" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "coexistence_electors" (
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
        CONSTRAINT "UQ_coexistence_elector_period_employee" UNIQUE ("period_id", "employee_id"),
        CONSTRAINT "UQ_coexistence_elector_token" UNIQUE ("token_hash"),
        CONSTRAINT "PK_coexistence_electors" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "coexistence_candidates" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "period_id" uuid NOT NULL,
        "employee_id" uuid NOT NULL,
        "full_name_snapshot" character varying(180) NOT NULL,
        "work_center_id_snapshot" uuid NOT NULL,
        "eligibility_confirmed_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "eligibility_confirmed_by" uuid NOT NULL,
        "external_vote_count" integer,
        CONSTRAINT "UQ_coexistence_candidate_period_employee" UNIQUE ("period_id", "employee_id"),
        CONSTRAINT "CHK_coexistence_candidate_votes" CHECK ("external_vote_count" IS NULL OR "external_vote_count" >= 0),
        CONSTRAINT "PK_coexistence_candidates" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "coexistence_ballots" (
        "id" uuid NOT NULL,
        "period_id" uuid NOT NULL,
        "candidate_id" uuid NOT NULL,
        "ballot_key" uuid NOT NULL,
        CONSTRAINT "UQ_coexistence_ballot_choice" UNIQUE ("ballot_key", "candidate_id"),
        CONSTRAINT "PK_coexistence_ballots" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "coexistence_members" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "period_id" uuid NOT NULL,
        "employee_id" uuid NOT NULL,
        "full_name_snapshot" character varying(180) NOT NULL,
        "representation" "public"."coexistence_members_representation_enum" NOT NULL,
        "seat_type" "public"."coexistence_members_seat_type_enum" NOT NULL,
        "seat_order" smallint NOT NULL,
        "eligibility_confirmed_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "eligibility_confirmed_by" uuid NOT NULL,
        CONSTRAINT "UQ_coexistence_member_employee" UNIQUE ("period_id", "employee_id"),
        CONSTRAINT "UQ_coexistence_member_seat" UNIQUE ("period_id", "representation", "seat_type", "seat_order"),
        CONSTRAINT "PK_coexistence_members" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `ALTER TABLE "coexistence_periods" ADD CONSTRAINT "FK_coexistence_period_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "coexistence_periods" ADD CONSTRAINT "FK_coexistence_period_center" FOREIGN KEY ("work_center_id") REFERENCES "work_centers"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "coexistence_periods" ADD CONSTRAINT "FK_coexistence_period_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "coexistence_periods" ADD CONSTRAINT "FK_coexistence_period_manual_actor" FOREIGN KEY ("manual_composition_acknowledged_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    for (const table of [
      'coexistence_electors',
      'coexistence_candidates',
      'coexistence_ballots',
      'coexistence_members',
    ]) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ADD CONSTRAINT "FK_${table}_period" FOREIGN KEY ("period_id") REFERENCES "coexistence_periods"("id") ON DELETE CASCADE`,
      );
    }
    for (const table of [
      'coexistence_electors',
      'coexistence_candidates',
      'coexistence_members',
    ]) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ADD CONSTRAINT "FK_${table}_employee" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT`,
      );
    }
    await queryRunner.query(
      `ALTER TABLE "coexistence_ballots" ADD CONSTRAINT "FK_coexistence_ballots_candidate" FOREIGN KEY ("candidate_id") REFERENCES "coexistence_candidates"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "coexistence_candidates" ADD CONSTRAINT "FK_coexistence_candidate_eligibility_actor" FOREIGN KEY ("eligibility_confirmed_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "coexistence_members" ADD CONSTRAINT "FK_coexistence_member_eligibility_actor" FOREIGN KEY ("eligibility_confirmed_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_coexistence_periods_company" ON "coexistence_periods" ("company_id", "term_starts_on" DESC) WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(`
      INSERT INTO "permissions" ("id", "name", "description", "is_active") VALUES
        ('${VIEW_PERMISSION_ID}', 'view:confidential-committees:own-company', 'Ver información confidencial de comités de la empresa', true),
        ('${SAVE_PERMISSION_ID}', 'save:confidential-committees:own-company', 'Gestionar información confidencial de comités de la empresa', true)
      ON CONFLICT ("name") DO UPDATE SET
        "description" = EXCLUDED."description",
        "is_active" = true
    `);
    await this.enableRolePermission(
      queryRunner,
      '78f2ab5e-0d76-4cc4-b107-5e6d7ee90a11',
      VIEW_PERMISSION_ID,
    );
    await this.enableRolePermission(
      queryRunner,
      '78f2ab5e-0d76-4cc4-b107-5e6d7ee90a12',
      SAVE_PERMISSION_ID,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "evidence_links" WHERE "target_type" = 'coexistence_period'`,
    );
    await queryRunner.query(`DROP TABLE "coexistence_members"`);
    await queryRunner.query(`DROP TABLE "coexistence_ballots"`);
    await queryRunner.query(`DROP TABLE "coexistence_candidates"`);
    await queryRunner.query(`DROP TABLE "coexistence_electors"`);
    await queryRunner.query(`DROP TABLE "coexistence_periods"`);
    await queryRunner.query(
      `DROP TYPE "public"."coexistence_members_seat_type_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."coexistence_members_representation_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."coexistence_periods_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."coexistence_periods_election_mode_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."coexistence_periods_scope_type_enum"`,
    );
    await queryRunner.query(
      `DELETE FROM "roles_permissions" WHERE "id" IN ('78f2ab5e-0d76-4cc4-b107-5e6d7ee90a11', '78f2ab5e-0d76-4cc4-b107-5e6d7ee90a12')`,
    );
    await queryRunner.query(
      `DELETE FROM "permissions" WHERE "id" IN ('${VIEW_PERMISSION_ID}', '${SAVE_PERMISSION_ID}')`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."evidence_links_target_type_enum" RENAME TO "evidence_links_target_type_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."evidence_links_target_type_enum" AS ENUM('responsible_sst', 'social_security_payroll', 'annual_plan_activity', 'medical_evaluation', 'risk_matrix_arl', 'control_measure', 'standard', 'work_event_report', 'investigation_action', 'copasst_period', 'copasst_commitment')`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_links" ALTER COLUMN "target_type" TYPE "public"."evidence_links_target_type_enum" USING "target_type"::text::"public"."evidence_links_target_type_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."evidence_links_target_type_enum_old"`,
    );
  }

  private async enableRolePermission(
    queryRunner: QueryRunner,
    id: string,
    permissionId: string,
  ): Promise<void> {
    await queryRunner.query(
      `
        INSERT INTO "roles_permissions" ("id", "role_id", "permission_id", "enabled")
        SELECT $1::uuid, $2::uuid, $3::uuid, true
        WHERE NOT EXISTS (
          SELECT 1 FROM "roles_permissions"
          WHERE "role_id" = $2 AND "permission_id" = $3
        )
        ON CONFLICT ("id") DO UPDATE SET "enabled" = true
      `,
      [id, COMPANY_ADMIN_ROLE_ID, permissionId],
    );
  }
}
