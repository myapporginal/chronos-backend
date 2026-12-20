import { RoleEnum } from '../roles/role.entity';
import { PlatformUsersService } from './platform-users.service';

describe('PlatformUsersService', () => {
  const userRepository = {
    findOne: jest.fn(),
    createQueryBuilder: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    softDelete: jest.fn(),
  };
  const roleRepository = { findOne: jest.fn(), find: jest.fn() };
  const companyRepository = { findOne: jest.fn(), find: jest.fn() };
  const service = new PlatformUsersService(
    userRepository as never,
    roleRepository as never,
    companyRepository as never,
  );

  beforeEach(() => jest.clearAllMocks());

  it('requires a password when creating an application user', async () => {
    userRepository.findOne.mockResolvedValue(null);

    await expect(
      service.save(
        'c2c73021-e45e-4997-88ce-a9432c387d72',
        {
          email: 'persona@chronos.test',
          first_name: 'Andrea',
          last_name: 'Pérez',
          company_id: null,
          role_id: RoleEnum.SUPER_ADMIN,
          is_active: true,
        },
        'another-user',
      ),
    ).rejects.toMatchObject({ status: 422 });
  });

  it('does not allow the actor to remove their own platform access', async () => {
    const id = 'c2c73021-e45e-4997-88ce-a9432c387d72';
    userRepository.findOne.mockResolvedValue({
      id,
      password: 'hash',
      companyId: null,
      roleId: RoleEnum.SUPER_ADMIN,
    });
    userRepository.createQueryBuilder.mockReturnValue({
      withDeleted: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(null),
    });
    roleRepository.findOne.mockResolvedValue({
      id: RoleEnum.SUPER_ADMIN,
      companyId: null,
      isActive: true,
    });

    await expect(
      service.save(
        id,
        {
          email: 'super@chronos.test',
          first_name: 'Super',
          last_name: 'Admin',
          company_id: null,
          role_id: RoleEnum.SUPER_ADMIN,
          is_active: false,
        },
        id,
      ),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('does not assign the super admin role to a tenant account', async () => {
    const id = 'c2c73021-e45e-4997-88ce-a9432c387d72';
    userRepository.findOne.mockResolvedValue({ id, password: 'hash' });
    userRepository.createQueryBuilder.mockReturnValue({
      withDeleted: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(null),
    });
    companyRepository.findOne.mockResolvedValue({
      id: 'a17dc6dd-d21c-4586-a113-64534909dd15',
      isActive: true,
    });
    roleRepository.findOne.mockResolvedValue({
      id: RoleEnum.SUPER_ADMIN,
      companyId: null,
      isActive: true,
    });

    await expect(
      service.save(
        id,
        {
          email: 'super@empresa.test',
          first_name: 'Super',
          last_name: 'Admin',
          company_id: 'a17dc6dd-d21c-4586-a113-64534909dd15',
          role_id: RoleEnum.SUPER_ADMIN,
          is_active: true,
        },
        'another-user',
      ),
    ).rejects.toMatchObject({ status: 422 });
  });

  it('does not assign a tenant role to an account without a company', async () => {
    const id = 'c2c73021-e45e-4997-88ce-a9432c387d72';
    userRepository.findOne.mockResolvedValue({ id, password: 'hash' });
    userRepository.createQueryBuilder.mockReturnValue({
      withDeleted: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(null),
    });
    roleRepository.findOne.mockResolvedValue({
      id: RoleEnum.ADMIN,
      companyId: null,
      isActive: true,
    });

    await expect(
      service.save(
        id,
        {
          email: 'admin-sin-empresa@chronos.test',
          first_name: 'Admin',
          last_name: 'Sin empresa',
          company_id: null,
          role_id: RoleEnum.ADMIN,
          is_active: true,
        },
        'another-user',
      ),
    ).rejects.toMatchObject({ status: 422 });
  });

  it('does not allow the actor to delete their own account', async () => {
    await expect(
      service.delete('same-user', 'same-user'),
    ).rejects.toMatchObject({
      status: 403,
    });
    expect(userRepository.softDelete).not.toHaveBeenCalled();
  });
});
