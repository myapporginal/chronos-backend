import { MigrationInterface, QueryRunner } from 'typeorm';

const ROLE_IDS = {
  SUPER_ADMIN: '0b09d0db-faac-4e6b-96f1-bcf702b136dc',
  ADMIN: '55c2cd14-fa96-464b-a2c9-d2e193cda5cc',
  RESPONSIBLE_SST: '7ff30d78-be0f-42eb-9a03-866ffd3ee008',
  LEGAL_REPRESENTATIVE: '591f92ff-1783-4e71-894f-df78e56972e5',
  OCCUPATIONAL_MEDICINE: 'aa12b9e8-087c-4c3a-b55e-4be6c0769a01',
  HUMAN_RESOURCES: 'aa12b9e8-087c-4c3a-b55e-4be6c0769a02',
  INCIDENT_INVESTIGATOR: 'aa12b9e8-087c-4c3a-b55e-4be6c0769a03',
  COEXISTENCE_COMMITTEE: 'aa12b9e8-087c-4c3a-b55e-4be6c0769a04',
  AUDITOR: '4ed0b348-f6f5-433f-8ef9-63dd3b818958',
} as const;

interface RoleSnapshot {
  id: string;
  name: string;
  description: string;
  permissions: string[];
}

const COMPANY_READ = [
  'show:companies',
  'view:positions:own-company',
  'view:work-centers:own-company',
  'view:work-areas:own-company',
  'view:employees:own-company',
];
const COMPANY_STRUCTURE_WRITE = [
  'save:positions:own-company',
  'save:work-centers:own-company',
  'save:work-areas:own-company',
  'save:employees:own-company',
];
const RISK_READ = [
  'show:hazard-families',
  'view:hazards:own-company',
  'view:risk-assessment:own-company',
];

const ROLES: RoleSnapshot[] = [
  {
    id: ROLE_IDS.SUPER_ADMIN,
    name: 'Superadministrador de plataforma',
    description:
      'Administra usuarios y roles globales sin acceder automáticamente a datos empresariales.',
    permissions: [
      'show:users:global',
      'save:users:global',
      'view:roles:global',
      'save:roles:global',
    ],
  },
  {
    id: ROLE_IDS.ADMIN,
    name: 'Administrador de empresa',
    description:
      'Administra la empresa, su equipo y la operación general, sin datos clínicos ni confidenciales.',
    permissions: [
      'show:users:own-company',
      'save:users:own-company',
      'view:roles:own-company',
      'save:roles:own-company',
      ...COMPANY_READ,
      'save:companies',
      ...COMPANY_STRUCTURE_WRITE,
      ...RISK_READ,
      'save:hazards:own-company',
      'save:risk-assessment:own-company',
      'view:compliance:own-company',
      'save:compliance:own-company',
      'view:events:own-company',
      'save:events:own-company',
      'view:medical-actions:own-company',
      'save:medical-actions:own-company',
    ],
  },
  {
    id: ROLE_IDS.RESPONSIBLE_SST,
    name: 'Responsable del SG-SST',
    description:
      'Gestiona técnicamente el SG-SST, los riesgos, eventos y acciones ocupacionales no clínicas.',
    permissions: [
      ...COMPANY_READ,
      ...COMPANY_STRUCTURE_WRITE,
      ...RISK_READ,
      'save:hazards:own-company',
      'save:risk-assessment:own-company',
      'approve:risk-assessment:own-company',
      'view:compliance:own-company',
      'save:compliance:own-company',
      'view:events:own-company',
      'save:events:own-company',
      'view:medical-actions:own-company',
      'save:medical-actions:own-company',
    ],
  },
  {
    id: ROLE_IDS.LEGAL_REPRESENTATIVE,
    name: 'Representante legal',
    description:
      'Consulta el cumplimiento y formaliza las aceptaciones reservadas al empleador.',
    permissions: [
      'show:companies',
      'view:compliance:own-company',
      'view:risk-assessment:own-company',
      'view:events:own-company',
      'accept:sst-designation:own-company',
      'accept:annual-plan:own-company',
      'accept:compliance-documents:own-company',
    ],
  },
  {
    id: ROLE_IDS.OCCUPATIONAL_MEDICINE,
    name: 'Profesional de medicina del trabajo',
    description:
      'Gestiona evaluaciones y conceptos clínicos protegidos y sus acciones ocupacionales.',
    permissions: [
      ...COMPANY_READ,
      'view:compliance:own-company',
      'view:medical-records:own-company',
      'save:medical-records:own-company',
      'view:medical-actions:own-company',
      'save:medical-actions:own-company',
    ],
  },
  {
    id: ROLE_IDS.HUMAN_RESOURCES,
    name: 'Talento humano',
    description:
      'Gestiona personas, estructura y acciones laborales sin acceder a información clínica.',
    permissions: [
      'show:users:own-company',
      'save:users:own-company',
      'view:roles:own-company',
      ...COMPANY_READ,
      ...COMPANY_STRUCTURE_WRITE,
      'view:compliance:own-company',
      'view:medical-actions:own-company',
      'save:medical-actions:own-company',
    ],
  },
  {
    id: ROLE_IDS.INCIDENT_INVESTIGATOR,
    name: 'Investigador de incidentes',
    description:
      'Investiga eventos laborales con acceso contextual de solo lectura a personas y riesgos.',
    permissions: [
      ...COMPANY_READ,
      ...RISK_READ,
      'view:compliance:own-company',
      'view:events:own-company',
      'save:events:own-company',
    ],
  },
  {
    id: ROLE_IDS.COEXISTENCE_COMMITTEE,
    name: 'Comité de convivencia',
    description:
      'Gestiona exclusivamente la información confidencial del Comité de Convivencia.',
    permissions: [
      'show:companies',
      'view:employees:own-company',
      'view:compliance:own-company',
      'view:confidential-committees:own-company',
      'save:confidential-committees:own-company',
    ],
  },
  {
    id: ROLE_IDS.AUDITOR,
    name: 'Auditor / Solo lectura',
    description:
      'Consulta información general del SG-SST sin modificar datos sensibles ni operativos.',
    permissions: [
      ...COMPANY_READ,
      ...RISK_READ,
      'view:compliance:own-company',
      'view:events:own-company',
    ],
  },
];

const LEGACY_ROLES: RoleSnapshot[] = [
  {
    id: ROLE_IDS.SUPER_ADMIN,
    name: 'Super Admin',
    description: 'Administrador de todo el sistema',
    permissions: [
      'show:users:global',
      'save:users:global',
      'view:roles:global',
      'save:roles:global',
    ],
  },
  {
    id: ROLE_IDS.ADMIN,
    name: 'Admin',
    description: 'Administrador de la empresa',
    permissions: [
      'show:users:own-company',
      'save:users:own-company',
      'view:roles:own-company',
      'save:roles:own-company',
      'show:companies',
      'save:companies',
      'view:positions:own-company',
      'save:positions:own-company',
      'view:work-centers:own-company',
      'save:work-centers:own-company',
      'view:employees:own-company',
      'save:employees:own-company',
      'show:hazard-families',
      'view:hazards:own-company',
      'save:hazards:own-company',
      'view:risk-assessment:own-company',
      'save:risk-assessment:own-company',
      'approve:risk-assessment:own-company',
      'view:compliance:own-company',
      'save:compliance:own-company',
      'view:events:own-company',
      'save:events:own-company',
      'view:confidential-committees:own-company',
      'save:confidential-committees:own-company',
    ],
  },
  {
    id: ROLE_IDS.AUDITOR,
    name: 'User',
    description: 'Usuario del sistema',
    permissions: [],
  },
  {
    id: ROLE_IDS.LEGAL_REPRESENTATIVE,
    name: 'Representante legal',
    description: 'Representante autorizado para aceptar designaciones SST',
    permissions: [
      'view:compliance:own-company',
      'accept:sst-designation:own-company',
      'accept:annual-plan:own-company',
      'accept:compliance-documents:own-company',
    ],
  },
];

export class RebuildSystemRoleCatalog1796176600000 implements MigrationInterface {
  name = 'RebuildSystemRoleCatalog1796176600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `
        INSERT INTO "permissions" ("id", "company_id", "name", "description", "is_active")
        VALUES
          ('8c69f214-6d0a-4d5e-9b61-89f3e5614001', NULL, 'view:work-areas:own-company', 'Ver áreas de trabajo de la empresa', true),
          ('8c69f214-6d0a-4d5e-9b61-89f3e5614002', NULL, 'save:work-areas:own-company', 'Guardar áreas de trabajo de la empresa', true)
        ON CONFLICT ("name") DO UPDATE SET
          "description" = EXCLUDED."description",
          "is_active" = true,
          "deleted_at" = NULL
      `,
    );

    await this.upsertRoles(queryRunner, ROLES);

    const targetRoleIds = ROLES.map((role) => role.id);
    await queryRunner.query(
      `
        UPDATE "users"
        SET "role_id" = $1, "updated_at" = now()
        WHERE "company_id" IS NOT NULL
          AND NOT ("role_id" = ANY($2::uuid[]))
      `,
      [ROLE_IDS.AUDITOR, targetRoleIds],
    );
    await queryRunner.query(
      `
        UPDATE "users"
        SET "role_id" = $1, "updated_at" = now()
        WHERE "company_id" IS NULL AND "role_id" != $1
      `,
      [ROLE_IDS.SUPER_ADMIN],
    );

    await queryRunner.query(`DELETE FROM "roles_permissions"`);
    await queryRunner.query(
      `DELETE FROM "roles" WHERE NOT ("id" = ANY($1::uuid[]))`,
      [targetRoleIds],
    );
    await this.insertRolePermissions(queryRunner, ROLES);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const legacyRoleIds = LEGACY_ROLES.map((role) => role.id);

    await queryRunner.query(
      `
        UPDATE "users"
        SET "role_id" = CASE
          WHEN "role_id" = $1 THEN $2::uuid
          ELSE $3::uuid
        END,
        "updated_at" = now()
        WHERE "company_id" IS NOT NULL
          AND NOT ("role_id" = ANY($4::uuid[]))
      `,
      [ROLE_IDS.AUDITOR, ROLE_IDS.AUDITOR, ROLE_IDS.ADMIN, legacyRoleIds],
    );
    await queryRunner.query(`DELETE FROM "roles_permissions"`);
    await queryRunner.query(
      `DELETE FROM "roles" WHERE NOT ("id" = ANY($1::uuid[]))`,
      [legacyRoleIds],
    );
    await this.upsertRoles(queryRunner, LEGACY_ROLES);
    await this.insertRolePermissions(queryRunner, LEGACY_ROLES);
    await queryRunner.query(
      `
        DELETE FROM "permissions"
        WHERE "name" IN (
          'view:work-areas:own-company',
          'save:work-areas:own-company'
        )
      `,
    );
  }

  private async upsertRoles(
    queryRunner: QueryRunner,
    roles: RoleSnapshot[],
  ): Promise<void> {
    for (const role of roles) {
      await queryRunner.query(
        `
          INSERT INTO "roles" (
            "id", "company_id", "name", "description", "is_active"
          )
          VALUES ($1, NULL, $2, $3, true)
          ON CONFLICT ("id") DO UPDATE SET
            "company_id" = NULL,
            "name" = EXCLUDED."name",
            "description" = EXCLUDED."description",
            "is_active" = true,
            "deleted_at" = NULL,
            "updated_at" = now()
        `,
        [role.id, role.name, role.description],
      );
    }
  }

  private async insertRolePermissions(
    queryRunner: QueryRunner,
    roles: RoleSnapshot[],
  ): Promise<void> {
    for (const role of roles) {
      if (!role.permissions.length) continue;

      const result = (await queryRunner.query(
        `
          INSERT INTO "roles_permissions" (
            "id", "role_id", "permission_id", "enabled"
          )
          SELECT
            (
              substr(md5($1::text || ':' || permission."id"::text), 1, 8) || '-' ||
              substr(md5($1::text || ':' || permission."id"::text), 9, 4) || '-' ||
              substr(md5($1::text || ':' || permission."id"::text), 13, 4) || '-' ||
              substr(md5($1::text || ':' || permission."id"::text), 17, 4) || '-' ||
              substr(md5($1::text || ':' || permission."id"::text), 21, 12)
            )::uuid,
            $1::uuid,
            permission."id",
            true
          FROM "permissions" permission
          WHERE permission."name" = ANY($2::varchar[])
            AND permission."is_active" = true
            AND permission."deleted_at" IS NULL
          RETURNING "permission_id"
        `,
        [role.id, role.permissions],
      )) as unknown[];

      if (result.length !== role.permissions.length) {
        throw new Error(
          `No se pudo construir la matriz completa para el rol ${role.name}.`,
        );
      }
    }
  }
}
