import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEvidenceVigencyAndAssessmentSelection1796176400000 implements MigrationInterface {
  name = 'AddEvidenceVigencyAndAssessmentSelection1796176400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "evidence_documents" ADD "valid_from" date`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_documents" ADD "valid_until" date`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_documents" ADD "review_due_on" date`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_documents" ADD "validity_source" character varying(255)`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_documents" ADD "warning_days" smallint NOT NULL DEFAULT 30`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_documents" ADD CONSTRAINT "CHK_evidence_documents_warning_days" CHECK ("warning_days" BETWEEN 1 AND 365)`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_documents" ADD CONSTRAINT "CHK_evidence_documents_single_deadline" CHECK ("valid_until" IS NULL OR "review_due_on" IS NULL)`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_documents" ADD CONSTRAINT "CHK_evidence_documents_deadline_source" CHECK (("valid_until" IS NULL AND "review_due_on" IS NULL) OR ("validity_source" IS NOT NULL AND btrim("validity_source") <> ''))`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_documents" ADD CONSTRAINT "CHK_evidence_documents_valid_period" CHECK ("valid_from" IS NULL OR "valid_until" IS NULL OR "valid_until" >= "valid_from")`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" ADD "selected_evidence" jsonb NOT NULL DEFAULT '[]'::jsonb`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessment_history" ADD "previous_selected_evidence" jsonb NOT NULL DEFAULT '[]'::jsonb`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessment_history" ADD "new_selected_evidence" jsonb NOT NULL DEFAULT '[]'::jsonb`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "standard_assessment_history" DROP COLUMN "new_selected_evidence"`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessment_history" DROP COLUMN "previous_selected_evidence"`,
    );
    await queryRunner.query(
      `ALTER TABLE "standard_assessments" DROP COLUMN "selected_evidence"`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_documents" DROP CONSTRAINT "CHK_evidence_documents_single_deadline"`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_documents" DROP CONSTRAINT "CHK_evidence_documents_valid_period"`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_documents" DROP CONSTRAINT "CHK_evidence_documents_deadline_source"`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_documents" DROP CONSTRAINT "CHK_evidence_documents_warning_days"`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_documents" DROP COLUMN "warning_days"`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_documents" DROP COLUMN "validity_source"`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_documents" DROP COLUMN "review_due_on"`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_documents" DROP COLUMN "valid_until"`,
    );
    await queryRunner.query(
      `ALTER TABLE "evidence_documents" DROP COLUMN "valid_from"`,
    );
  }
}
