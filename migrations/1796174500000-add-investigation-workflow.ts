import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddInvestigationWorkflow1796174500000 implements MigrationInterface {
  name = 'AddInvestigationWorkflow1796174500000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "work_event_investigations" DROP CONSTRAINT "CHK_work_event_investigation_closure"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."work_event_investigations_status_enum" RENAME TO "work_event_investigations_status_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."work_event_investigations_status_enum" AS ENUM('draft', 'in_review', 'closed')`,
    );
    await queryRunner.query(
      `ALTER TABLE "work_event_investigations" ALTER COLUMN "status" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TABLE "work_event_investigations" ALTER COLUMN "status" TYPE "public"."work_event_investigations_status_enum" USING "status"::text::"public"."work_event_investigations_status_enum"`,
    );
    await queryRunner.query(
      `ALTER TABLE "work_event_investigations" ALTER COLUMN "status" SET DEFAULT 'draft'`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."work_event_investigations_status_enum_old"`,
    );
    await queryRunner.query(
      `ALTER TABLE "work_event_investigations" ADD "revision" smallint NOT NULL DEFAULT 1`,
    );
    await queryRunner.query(`
      ALTER TABLE "work_event_investigations"
      ADD CONSTRAINT "CHK_work_event_investigation_closure" CHECK (
        ("status" IN ('draft', 'in_review') AND "closed_at" IS NULL AND "closed_by" IS NULL)
        OR ("status" = 'closed' AND "closed_at" IS NOT NULL AND "closed_by" IS NOT NULL)
      )
    `);

    await queryRunner.query(
      `CREATE TYPE "public"."investigation_reviews_status_enum" AS ENUM('pending', 'changes_requested', 'approved', 'closed')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."investigation_acceptances_kind_enum" AS ENUM('investigator', 'legal_representative', 'delegate')`,
    );
    await queryRunner.query(`
      CREATE TABLE "investigation_reviews" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "investigation_id" uuid NOT NULL,
        "sequence" smallint NOT NULL,
        "status" "public"."investigation_reviews_status_enum" NOT NULL,
        "team_version" smallint NOT NULL,
        "analysis_version" smallint NOT NULL,
        "snapshot" jsonb NOT NULL,
        "snapshot_hash" character varying(64) NOT NULL,
        "submitted_by" uuid NOT NULL,
        "submitted_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "reviewed_by" uuid,
        "reviewed_at" TIMESTAMP WITH TIME ZONE,
        "review_notes" text,
        "closed_by" uuid,
        "closed_at" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "UQ_investigation_reviews_sequence" UNIQUE ("investigation_id", "sequence"),
        CONSTRAINT "PK_investigation_reviews" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "investigation_acceptances" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "review_id" uuid NOT NULL,
        "participant_id" uuid,
        "kind" "public"."investigation_acceptances_kind_enum" NOT NULL,
        "full_name" character varying(180) NOT NULL,
        "role_title" character varying(180) NOT NULL,
        "delegation_reference" character varying(250),
        "accepted_by" uuid,
        "accepted_at" TIMESTAMP WITH TIME ZONE,
        "declaration_version" character varying(50) NOT NULL,
        "declaration_text" text NOT NULL,
        "token_hash" character varying(64),
        "token_expires_at" TIMESTAMP WITH TIME ZONE,
        "token_used_at" TIMESTAMP WITH TIME ZONE,
        "created_by" uuid NOT NULL,
        CONSTRAINT "UQ_investigation_acceptances_token" UNIQUE ("token_hash"),
        CONSTRAINT "CHK_investigation_acceptance_target" CHECK (
          ("kind" = 'investigator' AND "participant_id" IS NOT NULL)
          OR ("kind" IN ('legal_representative', 'delegate') AND "participant_id" IS NULL)
        ),
        CONSTRAINT "PK_investigation_acceptances" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "investigation_transitions" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "investigation_id" uuid NOT NULL,
        "from_status" "public"."work_event_investigations_status_enum" NOT NULL,
        "to_status" "public"."work_event_investigations_status_enum" NOT NULL,
        "revision" smallint NOT NULL,
        "reason" text,
        "actor_id" uuid NOT NULL,
        CONSTRAINT "PK_investigation_transitions" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_investigation_acceptance_participant" ON "investigation_acceptances" ("review_id", "participant_id") WHERE "participant_id" IS NOT NULL AND "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_investigation_acceptance_authority" ON "investigation_acceptances" ("review_id") WHERE "kind" IN ('legal_representative', 'delegate') AND "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_investigation_reviews_latest" ON "investigation_reviews" ("investigation_id", "sequence" DESC) WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_reviews" ADD CONSTRAINT "FK_investigation_reviews_company" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_reviews" ADD CONSTRAINT "FK_investigation_reviews_investigation" FOREIGN KEY ("investigation_id") REFERENCES "work_event_investigations"("id") ON DELETE CASCADE`,
    );
    for (const [column, name] of [
      ['submitted_by', 'submitter'],
      ['reviewed_by', 'reviewer'],
      ['closed_by', 'closer'],
    ]) {
      await queryRunner.query(
        `ALTER TABLE "investigation_reviews" ADD CONSTRAINT "FK_investigation_reviews_${name}" FOREIGN KEY ("${column}") REFERENCES "users"("id") ON DELETE RESTRICT`,
      );
    }
    await queryRunner.query(
      `ALTER TABLE "investigation_acceptances" ADD CONSTRAINT "FK_investigation_acceptances_review" FOREIGN KEY ("review_id") REFERENCES "investigation_reviews"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_acceptances" ADD CONSTRAINT "FK_investigation_acceptances_participant" FOREIGN KEY ("participant_id") REFERENCES "investigation_team_participants"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_acceptances" ADD CONSTRAINT "FK_investigation_acceptances_user" FOREIGN KEY ("accepted_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_acceptances" ADD CONSTRAINT "FK_investigation_acceptances_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_transitions" ADD CONSTRAINT "FK_investigation_transitions_investigation" FOREIGN KEY ("investigation_id") REFERENCES "work_event_investigations"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_transitions" ADD CONSTRAINT "FK_investigation_transitions_actor" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "investigation_transitions"`);
    await queryRunner.query(`DROP TABLE "investigation_acceptances"`);
    await queryRunner.query(`DROP TABLE "investigation_reviews"`);
    await queryRunner.query(
      `DROP TYPE "public"."investigation_acceptances_kind_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."investigation_reviews_status_enum"`,
    );
    await queryRunner.query(
      `ALTER TABLE "work_event_investigations" DROP CONSTRAINT "CHK_work_event_investigation_closure"`,
    );
    await queryRunner.query(
      `ALTER TABLE "work_event_investigations" DROP COLUMN "revision"`,
    );
    await queryRunner.query(
      `UPDATE "work_event_investigations" SET "status" = 'draft' WHERE "status" = 'in_review'`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."work_event_investigations_status_enum" RENAME TO "work_event_investigations_status_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."work_event_investigations_status_enum" AS ENUM('draft', 'closed')`,
    );
    await queryRunner.query(
      `ALTER TABLE "work_event_investigations" ALTER COLUMN "status" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TABLE "work_event_investigations" ALTER COLUMN "status" TYPE "public"."work_event_investigations_status_enum" USING "status"::text::"public"."work_event_investigations_status_enum"`,
    );
    await queryRunner.query(
      `ALTER TABLE "work_event_investigations" ALTER COLUMN "status" SET DEFAULT 'draft'`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."work_event_investigations_status_enum_old"`,
    );
    await queryRunner.query(`
      ALTER TABLE "work_event_investigations"
      ADD CONSTRAINT "CHK_work_event_investigation_closure" CHECK (
        ("status" = 'draft' AND "closed_at" IS NULL AND "closed_by" IS NULL)
        OR ("status" = 'closed' AND "closed_at" IS NOT NULL AND "closed_by" IS NOT NULL)
      )
    `);
  }
}
