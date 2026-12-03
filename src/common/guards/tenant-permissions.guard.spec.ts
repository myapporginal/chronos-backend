import type { ExecutionContext } from '@nestjs/common';
import { PERMISSIONS_KEY } from '../decorators/require-permissions.decorator';
import { ALLOW_PLATFORM_ACCESS_KEY } from '../decorators/allow-platform-access.decorator';
import { PLATFORM_ONLY_KEY } from '../decorators/platform-only.decorator';
import { RoleEnum } from '@modules/access-control/roles/role.entity';
import { TenantPermissionsGuard } from './tenant-permissions.guard';

describe('TenantPermissionsGuard', () => {
  let requiredPermissions = ['save:roles:own-company'];
  let allowPlatformAccess = false;
  let platformOnly = false;
  const request = {
    headers: { authorization: 'Bearer token' },
  } as Record<string, unknown>;
  const reflector = {
    getAllAndOverride: jest.fn((key: string) => {
      if (key === PERMISSIONS_KEY) return requiredPermissions;
      if (key === ALLOW_PLATFORM_ACCESS_KEY) return allowPlatformAccess;
      if (key === PLATFORM_ONLY_KEY) return platformOnly;
      return false;
    }),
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
    requiredPermissions = ['save:roles:own-company'];
    allowPlatformAccess = false;
    platformOnly = false;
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

  it('allows a platform user through an explicit global permission', async () => {
    requiredPermissions = ['view:roles:global'];
    usersService.findOneById.mockResolvedValue({
      isActive: true,
      companyId: null,
      role: {
        id: RoleEnum.SUPER_ADMIN,
        isActive: true,
        rolePermissions: [
          {
            enabled: true,
            permission: { name: 'view:roles:global', isActive: true },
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
    expect(request['tenantId']).toBeNull();
  });

  it('denies a platform user access to routes without a platform policy', async () => {
    requiredPermissions = [];
    usersService.findOneById.mockResolvedValue({
      isActive: true,
      companyId: null,
      role: {
        id: RoleEnum.SUPER_ADMIN,
        isActive: true,
        rolePermissions: [],
      },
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

  it('allows the platform profile endpoint explicitly', async () => {
    requiredPermissions = [];
    allowPlatformAccess = true;
    usersService.findOneById.mockResolvedValue({
      isActive: true,
      companyId: null,
      role: {
        id: RoleEnum.SUPER_ADMIN,
        isActive: true,
        rolePermissions: [],
      },
    });
    const guard = new TenantPermissionsGuard(
      reflector as never,
      jwtService as never,
      usersService as never,
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('denies tenant users on platform-only routes even with a global scope', async () => {
    requiredPermissions = ['view:roles:global'];
    platformOnly = true;
    usersService.findOneById.mockResolvedValue({
      isActive: true,
      companyId: 'tenant-id',
      role: {
        id: RoleEnum.ADMIN,
        isActive: true,
        rolePermissions: [
          {
            enabled: true,
            permission: { name: 'view:roles:global', isActive: true },
          },
        ],
      },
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
});
