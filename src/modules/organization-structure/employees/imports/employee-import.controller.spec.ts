import 'reflect-metadata';
import { describe, it, expect } from '@jest/globals';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from '@common/decorators/require-permissions.decorator';
import { EmployeeImportController } from './employee-import.controller';
import { IMPORT_PERMISSION } from './employee-import.service';
import {
  SYSTEM_ROLES,
  SYSTEM_ROLE_IDS,
} from '@modules/access-control/roles/system-role.catalog';

describe('Employee import authorization', () => {
  it('protects every endpoint with the explicit administrative import permission', () => {
    const reflector = new Reflector();
    for (const method of [
      'capacity',
      'notifications',
      'validate',
      'start',
      'list',
      'report',
      'read',
      'detail',
    ] as const) {
      expect(
        reflector.getAllAndOverride(PERMISSIONS_KEY, [
          EmployeeImportController.prototype[method],
          EmployeeImportController,
        ]),
      ).toEqual([IMPORT_PERMISSION]);
    }
    expect(
      SYSTEM_ROLES.filter((role) =>
        role.permissions.some((permission) => permission === IMPORT_PERMISSION),
      ).map((role) => role.id),
    ).toEqual([SYSTEM_ROLE_IDS.ADMIN]);
  });
});
