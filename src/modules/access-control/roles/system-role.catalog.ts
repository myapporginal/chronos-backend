export const SYSTEM_ROLE_IDS = {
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

export type SystemRoleId =
  (typeof SYSTEM_ROLE_IDS)[keyof typeof SYSTEM_ROLE_IDS];

export interface PermissionDefinition {
  id: string;
  name: string;
  description: string;
}

export const PERMISSION_CATALOG = [
  {
    id: 'c38f718c-b146-4bad-a6b4-41fcb2cb9001',
    name: 'import:employees:own-company',
    description: 'Importar empleados de la empresa',
  },
  {
    id: 'a6675003-70bf-43d1-892e-f6862c60afcc',
    name: 'show:users:global',
    description: 'Ver usuarios de toda la aplicación',
  },
  {
    id: '4ed0b348-f6f5-433f-8ef9-63dd3b818958',
    name: 'save:users:global',
    description: 'Administrar usuarios de toda la aplicación',
  },
  {
    id: '9adce3a8-7314-4f21-a76e-b093e2fa5e03',
    name: 'show:users:own-company',
    description: 'Ver usuarios de la empresa',
  },
  {
    id: '9adce3a8-7314-4f21-a76e-b093e2fa5e04',
    name: 'save:users:own-company',
    description: 'Administrar usuarios de la empresa',
  },
  {
    id: '9adce3a8-7314-4f21-a76e-b093e2fa5e01',
    name: 'view:roles:global',
    description: 'Ver roles globales de la aplicación',
  },
  {
    id: '9adce3a8-7314-4f21-a76e-b093e2fa5e02',
    name: 'save:roles:global',
    description: 'Administrar roles globales de la aplicación',
  },
  {
    id: '7b7399a0-5943-4eed-a080-1969cd2fa350',
    name: 'view:roles:own-company',
    description: 'Ver roles y permisos de la empresa',
  },
  {
    id: '4688a5e9-4f9b-481d-b8c1-bc6a346bcf3c',
    name: 'save:roles:own-company',
    description: 'Guardar roles y permisos de la empresa',
  },
  {
    id: 'f2e45e7b-0d41-47d2-8d5e-c9b1a072002e',
    name: 'show:companies',
    description: 'Ver empresas',
  },
  {
    id: 'c04f6a21-8b3b-497e-8462-706b8707d02f',
    name: 'save:companies',
    description: 'Guardar empresas',
  },
  {
    id: 'e6c8f5d1-2c4e-4b0a-9f3d-1e7c6b8d4a5f',
    name: 'view:positions:own-company',
    description: 'Ver cargos de la empresa',
  },
  {
    id: '260c1274-b925-400c-ba5c-32cd5db19771',
    name: 'save:positions:own-company',
    description: 'Guardar cargos de la empresa',
  },
  {
    id: 'f63f8158-4a7d-46ed-9bb0-9dbe70a80e99',
    name: 'view:work-centers:own-company',
    description: 'Ver centros de trabajo de la empresa',
  },
  {
    id: 'ef60a4c8-3dd8-4c55-ab8e-f2260ecacc65',
    name: 'save:work-centers:own-company',
    description: 'Guardar centros de trabajo de la empresa',
  },
  {
    id: '8c69f214-6d0a-4d5e-9b61-89f3e5614001',
    name: 'view:work-areas:own-company',
    description: 'Ver áreas de trabajo de la empresa',
  },
  {
    id: '8c69f214-6d0a-4d5e-9b61-89f3e5614002',
    name: 'save:work-areas:own-company',
    description: 'Guardar áreas de trabajo de la empresa',
  },
  {
    id: 'c5ed8297-992e-4c17-9d8f-530aa29e40b4',
    name: 'view:employees:own-company',
    description: 'Ver empleados de la empresa',
  },
  {
    id: 'a096c1b2-0247-49d0-b294-3cfc1a224e9d',
    name: 'save:employees:own-company',
    description: 'Guardar empleados de la empresa',
  },
  {
    id: '05d7d0d5-54de-4f40-82b5-a7d79e9c0286',
    name: 'show:hazard-families',
    description: 'Ver familias de peligros',
  },
  {
    id: '12f049b6-e2f0-467d-a328-f4605d4aa7b4',
    name: 'view:hazards:own-company',
    description: 'Ver peligros de la empresa',
  },
  {
    id: '1f313c44-2c98-4f06-997e-e5b76d2248f8',
    name: 'save:hazards:own-company',
    description: 'Guardar peligros de la empresa',
  },
  {
    id: 'd41fd8de-cfe7-41e3-8a4c-fb7413477a01',
    name: 'view:risk-assessment:own-company',
    description: 'Ver la matriz de peligros de la empresa',
  },
  {
    id: 'd41fd8de-cfe7-41e3-8a4c-fb7413477a02',
    name: 'save:risk-assessment:own-company',
    description: 'Guardar valoraciones en la matriz de peligros',
  },
  {
    id: 'd41fd8de-cfe7-41e3-8a4c-fb7413477a03',
    name: 'approve:risk-assessment:own-company',
    description: 'Aprobar técnicamente una versión de la matriz de peligros',
  },
  {
    id: 'c82ef239-8d96-47fa-864f-9851209b4301',
    name: 'view:compliance:own-company',
    description: 'Ver la gestión de estándares y evidencias de la empresa',
  },
  {
    id: 'c82ef239-8d96-47fa-864f-9851209b4302',
    name: 'save:compliance:own-company',
    description: 'Guardar la gestión de estándares y evidencias de la empresa',
  },
  {
    id: 'a65d0b61-d848-49f5-96fb-2ed3ec5c3ba7',
    name: 'accept:sst-designation:own-company',
    description:
      'Aceptar la designación del responsable SST como representante legal',
  },
  {
    id: '4c65e913-7a75-4c61-a8e7-b3fe9d233bc2',
    name: 'accept:annual-plan:own-company',
    description: 'Aceptar el Plan Anual de Trabajo como representante legal',
  },
  {
    id: 'ab62ea1d-eac7-48d0-b243-22cd654d2301',
    name: 'accept:compliance-documents:own-company',
    description: 'Aceptar documentos de cumplimiento en nombre del empleador',
  },
  {
    id: '6da7d310-5636-4974-844e-3caa904f1501',
    name: 'view:events:own-company',
    description: 'Ver eventos de trabajo y sus soportes privados',
  },
  {
    id: '6da7d310-5636-4974-844e-3caa904f1502',
    name: 'save:events:own-company',
    description:
      'Registrar eventos, radicaciones, soportes y horarios operativos',
  },
  {
    id: '78f2ab5e-0d76-4cc4-b107-5e6d7ee90a01',
    name: 'view:confidential-committees:own-company',
    description: 'Ver información confidencial de comités de la empresa',
  },
  {
    id: '78f2ab5e-0d76-4cc4-b107-5e6d7ee90a02',
    name: 'save:confidential-committees:own-company',
    description: 'Gestionar información confidencial de comités de la empresa',
  },
  {
    id: '31b9bd5d-3a93-4ccd-903a-96ee8a746001',
    name: 'view:medical-records:own-company',
    description:
      'Consultar conceptos y recomendaciones médicas individuales protegidas',
  },
  {
    id: '31b9bd5d-3a93-4ccd-903a-96ee8a746002',
    name: 'save:medical-records:own-company',
    description:
      'Registrar conceptos y recomendaciones médicas individuales protegidas',
  },
  {
    id: '31b9bd5d-3a93-4ccd-903a-96ee8a746003',
    name: 'view:medical-actions:own-company',
    description:
      'Consultar únicamente instrucciones y actuaciones ocupacionales asignadas',
  },
  {
    id: '31b9bd5d-3a93-4ccd-903a-96ee8a746004',
    name: 'save:medical-actions:own-company',
    description:
      'Gestionar actuaciones empresariales sin acceder al contenido clínico',
  },
] as const satisfies readonly PermissionDefinition[];

export type PermissionName = (typeof PERMISSION_CATALOG)[number]['name'];

export interface SystemRoleDefinition {
  id: SystemRoleId;
  companyId: null;
  name: string;
  description: string;
  permissions: readonly PermissionName[];
}

const COMPANY_READ = [
  'show:companies',
  'view:positions:own-company',
  'view:work-centers:own-company',
  'view:work-areas:own-company',
  'view:employees:own-company',
] as const satisfies readonly PermissionName[];

const COMPANY_STRUCTURE_WRITE = [
  'save:positions:own-company',
  'save:work-centers:own-company',
  'save:work-areas:own-company',
  'save:employees:own-company',
] as const satisfies readonly PermissionName[];

const RISK_READ = [
  'show:hazard-families',
  'view:hazards:own-company',
  'view:risk-assessment:own-company',
] as const satisfies readonly PermissionName[];

export const SYSTEM_ROLES = [
  {
    id: SYSTEM_ROLE_IDS.SUPER_ADMIN,
    companyId: null,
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
    id: SYSTEM_ROLE_IDS.ADMIN,
    companyId: null,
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
      'import:employees:own-company',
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
    id: SYSTEM_ROLE_IDS.RESPONSIBLE_SST,
    companyId: null,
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
    id: SYSTEM_ROLE_IDS.LEGAL_REPRESENTATIVE,
    companyId: null,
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
    id: SYSTEM_ROLE_IDS.OCCUPATIONAL_MEDICINE,
    companyId: null,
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
    id: SYSTEM_ROLE_IDS.HUMAN_RESOURCES,
    companyId: null,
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
    id: SYSTEM_ROLE_IDS.INCIDENT_INVESTIGATOR,
    companyId: null,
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
    id: SYSTEM_ROLE_IDS.COEXISTENCE_COMMITTEE,
    companyId: null,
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
    id: SYSTEM_ROLE_IDS.AUDITOR,
    companyId: null,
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
] as const satisfies readonly SystemRoleDefinition[];

const systemRoleIds = new Set<string>(SYSTEM_ROLES.map((role) => role.id));

export function isSystemRole(roleId: string): roleId is SystemRoleId {
  return systemRoleIds.has(roleId);
}
