import {
  PERMISSION_CATALOG,
  SYSTEM_ROLES,
  SYSTEM_ROLE_IDS,
} from './system-role.catalog';

describe('system role catalog', () => {
  it('defines the nine protected application roles', () => {
    expect(SYSTEM_ROLES).toHaveLength(9);
    expect(new Set(SYSTEM_ROLES.map((role) => role.id)).size).toBe(9);
    expect(SYSTEM_ROLES.every((role) => role.companyId === null)).toBe(true);
  });

  it('only grants protected clinical records to occupational medicine', () => {
    const clinicalRoles = SYSTEM_ROLES.filter((role) =>
      role.permissions.includes('view:medical-records:own-company'),
    );

    expect(clinicalRoles.map((role) => role.id)).toEqual([
      SYSTEM_ROLE_IDS.OCCUPATIONAL_MEDICINE,
    ]);
    expect(clinicalRoles[0].permissions).toContain(
      'save:medical-records:own-company',
    );
  });

  it('keeps confidential committee information isolated', () => {
    const confidentialRoles = SYSTEM_ROLES.filter((role) =>
      role.permissions.includes('view:confidential-committees:own-company'),
    );

    expect(confidentialRoles.map((role) => role.id)).toEqual([
      SYSTEM_ROLE_IDS.COEXISTENCE_COMMITTEE,
    ]);
  });

  it('reserves employer acceptances for the legal representative', () => {
    const acceptingRoles = SYSTEM_ROLES.filter((role) =>
      role.permissions.some((permission) => permission.startsWith('accept:')),
    );

    expect(acceptingRoles.map((role) => role.id)).toEqual([
      SYSTEM_ROLE_IDS.LEGAL_REPRESENTATIVE,
    ]);
  });

  it('only gives platform permissions to the platform administrator', () => {
    const platformRoles = SYSTEM_ROLES.filter((role) =>
      role.permissions.some((permission) => permission.endsWith(':global')),
    );

    expect(platformRoles.map((role) => role.id)).toEqual([
      SYSTEM_ROLE_IDS.SUPER_ADMIN,
    ]);
  });

  it('references only canonical permissions and includes work areas', () => {
    const permissionNames = new Set(
      PERMISSION_CATALOG.map((permission) => permission.name),
    );

    for (const role of SYSTEM_ROLES) {
      expect(
        role.permissions.every((permission) => permissionNames.has(permission)),
      ).toBe(true);
    }
    expect(permissionNames).toContain('view:work-areas:own-company');
    expect(permissionNames).toContain('save:work-areas:own-company');
  });
});
