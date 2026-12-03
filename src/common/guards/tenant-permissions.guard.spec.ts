import type { ExecutionContext } from '@nestjs/common';
import { PERMISSIONS_KEY } from '../decorators/require-permissions.decorator';
import { TenantPermissionsGuard } from './tenant-permissions.guard';

describe('TenantPermissionsGuard', () => {
  const request = {
    headers: { authorization: 'Bearer token' },
  } as Record<string, unknown>;
  const reflector = {
    getAllAndOverride: jest.fn((key: string) =>
      key === PERMISSIONS_KEY ? ['save:roles:own-company'] : false,
    ),
  };
  const jwtService = {
    verifyAsync: jest.fn().mockResolvedValue({
      sub: 'user-id',
      tenant_id: 'tenant-id',
      scopes: ['save:roles:own-company'],
    }),
  };
  const usersService = {
    findOneById: jest.fn(),
  };
  const context = {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;

  beforeEach(() => {
    jest.clearAllMocks();
    delete request['user'];
    delete request['tenantId'];
  });

  it('rejects a permission that remains in the token but was removed from the role', async () => {
    usersService.findOneById.mockResolvedValue({
      isActive: true,
      companyId: 'tenant-id',
      role: { isActive: true, rolePermissions: [] },
    });
    const guard = new TenantPermissionsGuard(
      reflector as never,
      jwtService as never,
      usersService as never,
    );

    await expect(guard.canActivate(context)).rejects.toMatchObject({
      status: 403,
    });
  });

  it('uses the current enabled role permissions from the database', async () => {
    usersService.findOneById.mockResolvedValue({
      isActive: true,
      companyId: 'tenant-id',
      role: {
        isActive: true,
        rolePermissions: [
          {
            enabled: true,
            permission: { name: 'save:roles:own-company', isActive: true },
          },
        ],
      },
    });
    const guard = new TenantPermissionsGuard(
      reflector as never,
      jwtService as never,
      usersService as never,
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });
});
