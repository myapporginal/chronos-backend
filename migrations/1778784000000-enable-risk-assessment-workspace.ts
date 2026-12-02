import { MigrationInterface, QueryRunner } from 'typeorm';

export class EnableRiskAssessmentWorkspace1778784000000 implements MigrationInterface {
  name = 'EnableRiskAssessmentWorkspace1778784000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `INSERT INTO "permissions" ("id", "name", "description") VALUES
        ('d41fd8de-cfe7-41e3-8a4c-fb7413477a01', 'view:risk-assessment:own-company', 'Ver la matriz de peligros de la empresa'),
        ('d41fd8de-cfe7-41e3-8a4c-fb7413477a02', 'save:risk-assessment:own-company', 'Guardar valoraciones en la matriz de peligros')
       ON CONFLICT ("id") DO NOTHING`,
    );
    await queryRunner.query(
      `INSERT INTO "roles_permissions" ("id", "role_id", "permission_id", "enabled") VALUES
        ('3b6afe23-ecc2-41a5-8cb8-f9a1215bc101', '0b09d0db-faac-4e6b-96f1-bcf702b136dc', 'd41fd8de-cfe7-41e3-8a4c-fb7413477a01', true),
        ('3b6afe23-ecc2-41a5-8cb8-f9a1215bc102', '0b09d0db-faac-4e6b-96f1-bcf702b136dc', 'd41fd8de-cfe7-41e3-8a4c-fb7413477a02', true),
        ('3b6afe23-ecc2-41a5-8cb8-f9a1215bc103', '55c2cd14-fa96-464b-a2c9-d2e193cda5cc', 'd41fd8de-cfe7-41e3-8a4c-fb7413477a01', true),
        ('3b6afe23-ecc2-41a5-8cb8-f9a1215bc104', '55c2cd14-fa96-464b-a2c9-d2e193cda5cc', 'd41fd8de-cfe7-41e3-8a4c-fb7413477a02', true)
       ON CONFLICT ("id") DO NOTHING`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_risk_assessments_company_updated" ON "risk_assessments" ("company_id", "updated_at")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_risk_assessments_company_updated"`,
    );
    await queryRunner.query(
      `DELETE FROM "roles_permissions" WHERE "id" IN ('3b6afe23-ecc2-41a5-8cb8-f9a1215bc101', '3b6afe23-ecc2-41a5-8cb8-f9a1215bc102', '3b6afe23-ecc2-41a5-8cb8-f9a1215bc103', '3b6afe23-ecc2-41a5-8cb8-f9a1215bc104')`,
    );
    await queryRunner.query(
      `DELETE FROM "permissions" WHERE "id" IN ('d41fd8de-cfe7-41e3-8a4c-fb7413477a01', 'd41fd8de-cfe7-41e3-8a4c-fb7413477a02')`,
    );
  }
}
