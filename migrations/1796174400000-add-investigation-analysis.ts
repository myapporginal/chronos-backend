import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddInvestigationAnalysis1796174400000 implements MigrationInterface {
  name = 'AddInvestigationAnalysis1796174400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."investigation_causes_level_enum" AS ENUM('immediate', 'basic')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."investigation_causes_nature_enum" AS ENUM('act', 'condition')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."investigation_actions_intervention_level_enum" AS ENUM('source', 'work_environment', 'worker')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."investigation_actions_status_enum" AS ENUM('pending', 'in_progress', 'completed')`,
    );
    await queryRunner.query(
      `ALTER TABLE "work_event_investigations" ADD "analysis_version" smallint NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `ALTER TABLE "work_event_investigations" ADD "factual_narrative" text`,
    );
    await queryRunner.query(
      `ALTER TABLE "work_event_investigations" ADD "analysis_method" character varying(120)`,
    );
    await queryRunner.query(
      `ALTER TABLE "work_event_investigations" ADD "conclusions" text`,
    );

    await queryRunner.query(`
      CREATE TABLE "investigation_causes" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "investigation_id" uuid NOT NULL,
        "analysis_version" smallint NOT NULL,
        "level" "public"."investigation_causes_level_enum" NOT NULL,
        "nature" "public"."investigation_causes_nature_enum" NOT NULL,
        "description" character varying(2000) NOT NULL,
        "evidence_note" character varying(1000),
        "created_by" uuid NOT NULL,
        CONSTRAINT "PK_investigation_causes" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "investigation_actions" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "investigation_id" uuid NOT NULL,
        "analysis_version" smallint NOT NULL,
        "description" character varying(2000) NOT NULL,
        "intervention_level" "public"."investigation_actions_intervention_level_enum" NOT NULL,
        "responsible_name" character varying(180) NOT NULL,
        "due_on" date NOT NULL,
        "status" "public"."investigation_actions_status_enum" NOT NULL DEFAULT 'pending',
        "completed_on" date,
        "created_by" uuid NOT NULL,
        CONSTRAINT "CHK_investigation_action_completion" CHECK (
          ("status" = 'completed' AND "completed_on" IS NOT NULL)
          OR ("status" <> 'completed' AND "completed_on" IS NULL)
        ),
        CONSTRAINT "PK_investigation_actions" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "investigation_action_causes" (
        "action_id" uuid NOT NULL,
        "cause_id" uuid NOT NULL,
        CONSTRAINT "PK_investigation_action_causes" PRIMARY KEY ("action_id", "cause_id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_investigation_causes_current" ON "investigation_causes" ("investigation_id", "analysis_version") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_investigation_actions_current" ON "investigation_actions" ("investigation_id", "analysis_version", "status") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_investigation_action_causes_cause" ON "investigation_action_causes" ("cause_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_causes" ADD CONSTRAINT "FK_investigation_causes_investigation" FOREIGN KEY ("investigation_id") REFERENCES "work_event_investigations"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_causes" ADD CONSTRAINT "FK_investigation_causes_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_actions" ADD CONSTRAINT "FK_investigation_actions_investigation" FOREIGN KEY ("investigation_id") REFERENCES "work_event_investigations"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_actions" ADD CONSTRAINT "FK_investigation_actions_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_action_causes" ADD CONSTRAINT "FK_investigation_action_causes_action" FOREIGN KEY ("action_id") REFERENCES "investigation_actions"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigation_action_causes" ADD CONSTRAINT "FK_investigation_action_causes_cause" FOREIGN KEY ("cause_id") REFERENCES "investigation_causes"("id") ON DELETE CASCADE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "investigation_action_causes"`);
    await queryRunner.query(`DROP TABLE "investigation_actions"`);
    await queryRunner.query(`DROP TABLE "investigation_causes"`);
    await queryRunner.query(
      `ALTER TABLE "work_event_investigations" DROP COLUMN "conclusions"`,
    );
    await queryRunner.query(
      `ALTER TABLE "work_event_investigations" DROP COLUMN "analysis_method"`,
    );
    await queryRunner.query(
      `ALTER TABLE "work_event_investigations" DROP COLUMN "factual_narrative"`,
    );
    await queryRunner.query(
      `ALTER TABLE "work_event_investigations" DROP COLUMN "analysis_version"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."investigation_actions_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."investigation_actions_intervention_level_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."investigation_causes_nature_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."investigation_causes_level_enum"`,
    );
  }
}
