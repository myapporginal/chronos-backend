import * as bcrypt from 'bcrypt';
import { instanceToPlain } from 'class-transformer';
import { AuthService } from './auth.service';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}));

describe('AuthService', () => {
  const user = {
    id: '1ce2ad45-8df7-4c06-b3c8-58f2441aa63f',
    companyId: 'a17dc6dd-d21c-4586-a113-64534909dd15',
    email: 'representante@empresa.test',
    password: 'hash',
    firstName: 'Laura',
    lastName: 'Gomez',
    isActive: true,
    role: {
      id: '591f92ff-1783-4e71-894f-df78e56972e5',
      name: 'Representante legal',
      rolePermissions: [
        {
          enabled: true,
          permission: {
            name: 'accept:sst-designation:own-company',
            isActive: true,
          },
        },
      ],
    },
  };

  const usersService = {
    findOneByEmail: jest.fn(),
    findOneById: jest.fn(),
  };
  const jwtService = { signAsync: jest.fn() };
  const complianceCycleService = { synchronizeCurrent: jest.fn() };
  const service = new AuthService(
    usersService as never,
    {} as never,
    jwtService as never,
    complianceCycleService as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('uses the immutable user UUID as the JWT subject', async () => {
    usersService.findOneByEmail.mockResolvedValue(user);
    jest.mocked(bcrypt.compare).mockResolvedValue(true as never);
    jwtService.signAsync.mockResolvedValue('token');

    await service.signIn(user.email, 'secret');

    expect(jwtService.signAsync).toHaveBeenCalledWith({
      sub: user.id,
      tenant_id: user.companyId,
      scopes: ['accept:sst-designation:own-company'],
    });
  });

  it('adds every active Super Admin permission to the JWT scopes', async () => {
    const scopes = [
      'show:users:global',
      'save:users:global',
      'view:roles:global',
      'save:roles:global',
    ];
    usersService.findOneByEmail.mockResolvedValue({
      ...user,
      companyId: null,
      role: {
        ...user.role,
        rolePermissions: scopes.map((name) => ({
          enabled: true,
          permission: { name, isActive: true },
        })),
      },
    });
    jest.mocked(bcrypt.compare).mockResolvedValue(true as never);
    jwtService.signAsync.mockResolvedValue('token');

    await service.signIn(user.email, 'secret');

    expect(jwtService.signAsync).toHaveBeenCalledWith({
      sub: user.id,
      tenant_id: null,
      scopes,
    });
  });

  it('loads the current user by the UUID stored in the token', async () => {
    usersService.findOneById.mockResolvedValue(user);

    const result = await service.me(user.id);

    expect(usersService.findOneById).toHaveBeenCalledWith(user.id);
    expect(result.id).toBe(user.id);
  });

  it('does not expose disabled or inactive permissions', async () => {
    usersService.findOneById.mockResolvedValue({
      ...user,
      role: {
        ...user.role,
        rolePermissions: [
          ...user.role.rolePermissions,
          {
            enabled: false,
            permission: { name: 'save:compliance:own-company', isActive: true },
          },
          {
            enabled: true,
            permission: { name: 'view:roles:own-company', isActive: false },
          },
        ],
      },
    });

    const result = await service.me(user.id);

    expect(result.scopes).toEqual(['accept:sst-designation:own-company']);
  });

  it('does not issue tokens for accounts pending activation', async () => {
    usersService.findOneByEmail.mockResolvedValue({ ...user, isActive: false });

    await expect(service.signIn(user.email, 'secret')).rejects.toBeDefined();
    expect(jwtService.signAsync).not.toHaveBeenCalled();
  });

  it('serializes a platform profile with an explicit null company', async () => {
    usersService.findOneById.mockResolvedValue({
      ...user,
      companyId: null,
      role: {
        ...user.role,
        rolePermissions: [
          {
            enabled: true,
            permission: { name: 'view:roles:global', isActive: true },
          },
        ],
      },
    });

    const result = instanceToPlain(await service.me(user.id));

    expect(result).toMatchObject({
      company_id: null,
      scopes: ['view:roles:global'],
    });
  });
});
