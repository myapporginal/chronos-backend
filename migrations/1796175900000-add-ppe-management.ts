import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPpeManagement1796175900000 implements MigrationInterface {
  name = 'AddPpeManagement1796175900000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."evidence_links_target_type_enum" ADD VALUE IF NOT EXISTS 'ppe_delivery'`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."ppe_items_category_enum" AS ENUM('head', 'eye_face', 'hearing', 'respiratory', 'hands_arms', 'body', 'feet_legs', 'fall_protection', 'other')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."ppe_delivery_items_status_enum" AS ENUM('active', 'replaced', 'damaged', 'lost', 'retired')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."ppe_replacements_reason_enum" AS ENUM('manufacturer', 'inspection', 'damage', 'loss', 'condition_change')`,
    );
    await queryRunner.query(`
      CREATE TABLE "ppe_items" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "code" character varying(80) NOT NULL,
        "name" character varying(180) NOT NULL,
        "category" "public"."ppe_items_category_enum" NOT NULL,
        "manufacturer" character varying(160),
        "reference" character varying(160),
        "standard_reference" character varying(240) NOT NULL,
        "requires_size" boolean NOT NULL DEFAULT false,
        "requires_serial" boolean NOT NULL DEFAULT false,
        "manufacturer_interval_days" integer,
        "inspection_interval_days" integer,
        "replace_on_damage" boolean NOT NULL DEFAULT true,
        "replace_on_loss" boolean NOT NULL DEFAULT true,
        "replace_on_condition_change" boolean NOT NULL DEFAULT true,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_by" uuid NOT NULL,
        "updated_by" uuid NOT NULL,
        CONSTRAINT "PK_ppe_items" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_ppe_manufacturer_interval" CHECK ("manufacturer_interval_days" IS NULL OR "manufacturer_interval_days" > 0),
        CONSTRAINT "CHK_ppe_inspection_interval" CHECK ("inspection_interval_days" IS NULL OR "inspection_interval_days" > 0),
        CONSTRAINT "CHK_ppe_replacement_rule" CHECK ("manufacturer_interval_days" IS NOT NULL OR "inspection_interval_days" IS NOT NULL OR "replace_on_damage" OR "replace_on_loss" OR "replace_on_condition_change")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "ppe_matrix_entries" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "year" smallint NOT NULL,
        "position_id" uuid NOT NULL,
        "risk_assessment_id" uuid NOT NULL,
        "ppe_item_id" uuid NOT NULL,
        "training_id" uuid,
        "quantity" smallint NOT NULL DEFAULT 1,
        "size_guidance" character varying(240),
        "usage_instructions" text NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "revision" smallint NOT NULL DEFAULT 1,
        "created_by" uuid NOT NULL,
        "updated_by" uuid NOT NULL,
        CONSTRAINT "PK_ppe_matrix_entries" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_ppe_matrix_year" CHECK ("year" BETWEEN 2000 AND 2100),
        CONSTRAINT "CHK_ppe_matrix_quantity" CHECK ("quantity" BETWEEN 1 AND 20)
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "ppe_matrix_revisions" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "matrix_entry_id" uuid NOT NULL,
        "revision" smallint NOT NULL,
        "change_reason" character varying(500) NOT NULL,
        "snapshot" jsonb NOT NULL,
        "changed_by" uuid NOT NULL,
        CONSTRAINT "PK_ppe_matrix_revisions" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "ppe_deliveries" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "year" smallint NOT NULL,
        "employee_id" uuid NOT NULL,
        "delivered_on" date NOT NULL,
        "delivered_by_name" character varying(180) NOT NULL,
        "accepted_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "accepted_by_name" character varying(220) NOT NULL,
        "acceptance_statement" character varying(500) NOT NULL,
        "created_by" uuid NOT NULL,
        CONSTRAINT "PK_ppe_deliveries" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_ppe_delivery_year" CHECK ("year" BETWEEN 2000 AND 2100)
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "ppe_delivery_items" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "delivery_id" uuid NOT NULL,
        "ppe_item_id" uuid NOT NULL,
        "matrix_entry_id" uuid,
        "quantity" smallint NOT NULL,
        "size" character varying(80),
        "serial_number" character varying(160),
        "item_snapshot" jsonb NOT NULL,
        "manufacturer_due_on" date,
        "inspection_due_on" date,
        "status" "public"."ppe_delivery_items_status_enum" NOT NULL,
        CONSTRAINT "PK_ppe_delivery_items" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_ppe_delivery_item_quantity" CHECK ("quantity" BETWEEN 1 AND 20)
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "ppe_replacements" (
        "id" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP,
        "company_id" uuid NOT NULL,
        "year" smallint NOT NULL,
        "original_item_id" uuid NOT NULL,
        "replacement_item_id" uuid NOT NULL,
        "reason" "public"."ppe_replacements_reason_enum" NOT NULL,
        "occurred_on" date NOT NULL,
        "notes" text NOT NULL,
        "created_by" uuid NOT NULL,
        CONSTRAINT "PK_ppe_replacements" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_ppe_item_company_code" ON "ppe_items" ("company_id", LOWER("code")) WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_ppe_matrix_assignment" ON "ppe_matrix_entries" ("company_id", "year", "position_id", "risk_assessment_id", "ppe_item_id") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_ppe_matrix_revision" ON "ppe_matrix_revisions" ("matrix_entry_id", "revision")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_ppe_delivery_employee_date" ON "ppe_deliveries" ("company_id", "year", "employee_id", "delivered_on") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_ppe_delivery_item_due" ON "ppe_delivery_items" ("status", "manufacturer_due_on", "inspection_due_on") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_ppe_replacement_original" ON "ppe_replacements" ("original_item_id") WHERE "deleted_at" IS NULL`,
    );
    const foreignKeys = [
      [
        'ppe_items',
        'company_id',
        'companies',
        'CASCADE',
        'FK_ppe_item_company',
      ],
      ['ppe_items', 'created_by', 'users', 'RESTRICT', 'FK_ppe_item_creator'],
      ['ppe_items', 'updated_by', 'users', 'RESTRICT', 'FK_ppe_item_updater'],
      [
        'ppe_matrix_entries',
        'company_id',
        'companies',
        'CASCADE',
        'FK_ppe_matrix_company',
      ],
      [
        'ppe_matrix_entries',
        'position_id',
        'positions',
        'RESTRICT',
        'FK_ppe_matrix_position',
      ],
      [
        'ppe_matrix_entries',
        'risk_assessment_id',
        'risk_assessments',
        'RESTRICT',
        'FK_ppe_matrix_risk',
      ],
      [
        'ppe_matrix_entries',
        'ppe_item_id',
        'ppe_items',
        'RESTRICT',
        'FK_ppe_matrix_item',
      ],
      [
        'ppe_matrix_entries',
        'created_by',
        'users',
        'RESTRICT',
        'FK_ppe_matrix_creator',
      ],
      [
        'ppe_matrix_entries',
        'updated_by',
        'users',
        'RESTRICT',
        'FK_ppe_matrix_updater',
      ],
      [
        'ppe_matrix_revisions',
        'company_id',
        'companies',
        'CASCADE',
        'FK_ppe_revision_company',
      ],
      [
        'ppe_matrix_revisions',
        'matrix_entry_id',
        'ppe_matrix_entries',
        'CASCADE',
        'FK_ppe_revision_entry',
      ],
      [
        'ppe_matrix_revisions',
        'changed_by',
        'users',
        'RESTRICT',
        'FK_ppe_revision_actor',
      ],
      [
        'ppe_deliveries',
        'company_id',
        'companies',
        'CASCADE',
        'FK_ppe_delivery_company',
      ],
      [
        'ppe_deliveries',
        'employee_id',
        'employees',
        'RESTRICT',
        'FK_ppe_delivery_employee',
      ],
      [
        'ppe_deliveries',
        'created_by',
        'users',
        'RESTRICT',
        'FK_ppe_delivery_creator',
      ],
      [
        'ppe_delivery_items',
        'delivery_id',
        'ppe_deliveries',
        'CASCADE',
        'FK_ppe_delivery_item_delivery',
      ],
      [
        'ppe_delivery_items',
        'ppe_item_id',
        'ppe_items',
        'RESTRICT',
        'FK_ppe_delivery_item_catalog',
      ],
      [
        'ppe_replacements',
        'company_id',
        'companies',
        'CASCADE',
        'FK_ppe_replacement_company',
      ],
      [
        'ppe_replacements',
        'original_item_id',
        'ppe_delivery_items',
        'RESTRICT',
        'FK_ppe_replacement_original',
      ],
      [
        'ppe_replacements',
        'replacement_item_id',
        'ppe_delivery_items',
        'RESTRICT',
        'FK_ppe_replacement_new',
      ],
      [
        'ppe_replacements',
        'created_by',
        'users',
        'RESTRICT',
        'FK_ppe_replacement_creator',
      ],
    ];
    for (const [table, column, target, onDelete, name] of foreignKeys) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ADD CONSTRAINT "${name}" FOREIGN KEY ("${column}") REFERENCES "${target}"("id") ON DELETE ${onDelete}`,
      );
    }
    await queryRunner.query(
      `ALTER TABLE "ppe_matrix_entries" ADD CONSTRAINT "FK_ppe_matrix_training" FOREIGN KEY ("training_id") REFERENCES "sst_trainings"("id") ON DELETE SET NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "ppe_delivery_items" ADD CONSTRAINT "FK_ppe_delivery_item_matrix" FOREIGN KEY ("matrix_entry_id") REFERENCES "ppe_matrix_entries"("id") ON DELETE SET NULL`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "evidence_links" WHERE "target_type" = 'ppe_delivery'`,
    );
    await queryRunner.query(`DROP TABLE "ppe_replacements"`);
    await queryRunner.query(`DROP TABLE "ppe_delivery_items"`);
    await queryRunner.query(`DROP TABLE "ppe_deliveries"`);
    await queryRunner.query(`DROP TABLE "ppe_matrix_revisions"`);
    await queryRunner.query(`DROP TABLE "ppe_matrix_entries"`);
    await queryRunner.query(`DROP TABLE "ppe_items"`);
    await queryRunner.query(
      `DROP TYPE "public"."ppe_replacements_reason_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."ppe_delivery_items_status_enum"`,
    );
    await queryRunner.query(`DROP TYPE "public"."ppe_items_category_enum"`);
    await queryRunner.query(
      `ALTER TYPE "public"."evidence_links_target_type_enum" RENAME TO "evidence_links_target_type_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."evidence_links_target_type_enum" AS ENUM('responsible_sst', 'social_security_payroll', 'annual_plan_activity', 'medical_evaluation', 'medical_restriction', 'risk_matrix_arl', 'control_measure', 'standard', 'work_event_report', 'investigation_action', 'copasst_period', 'copasst_commitment', 'coexistence_period', 'sst_policy_version', 'sst_policy_dissemination', 'health_diagnosis_report', 'occupational_medicine_activity', 'maintenance_execution')`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_links" ALTER COLUMN "target_type" TYPE "public"."evidence_links_target_type_enum" USING "target_type"::text::"public"."evidence_links_target_type_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."evidence_links_target_type_enum_old"`,
    );
  }
}
