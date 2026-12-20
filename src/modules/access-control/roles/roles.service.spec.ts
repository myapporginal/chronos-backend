import { RolesService } from './roles.service';
import { RoleEnum } from './role.entity';

describe('RolesService', () => {
  const roleRepository = {
    findOne: jest.fn(),
  };
  const permissionRepository = {
    find: jest.fn(),
  };
  const dataSource = {
    transaction: jest.fn(),
  };
  const service = new RolesService(
    roleRepository as never,
    permissionRepository as never,
    dataSource as never,
  );

  beforeEach(() => jest.clearAllMocks());

  it('does not let a tenant mutate a global system role', async () => {
    roleRepository.findOne.mockResolvedValue({
      id: '55c2cd14-fa96-464b-a2c9-d2e193cda5cc',
      companyId: null,
    });

    await expect(
      service.save(
        '55c2cd14-fa96-464b-a2c9-d2e193cda5cc',
        { name: 'Administrador', permission_ids: [] },
        'a17dc6dd-d21c-4586-a113-64534909dd15',
      ),
    ).rejects.toMatchObject({ status: 403 });
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('keeps the super admin role protected from global edits', async () => {
    roleRepository.findOne.mockResolvedValue({
      id: RoleEnum.SUPER_ADMIN,
      companyId: null,
    });

    await expect(
      service.saveGlobal(RoleEnum.SUPER_ADMIN, {
        name: 'Super Admin',
        permission_ids: [],
      }),
    ).rejects.toMatchObject({ status: 403 });
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('keeps every system role protected from global edits', async () => {
    roleRepository.findOne.mockResolvedValue({
      id: RoleEnum.RESPONSIBLE_SST,
      companyId: null,
    });

    await expect(
      service.saveGlobal(RoleEnum.RESPONSIBLE_SST, {
        name: 'Responsable SG-SST alterado',
        permission_ids: [],
      }),
    ).rejects.toMatchObject({ status: 403 });
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });
});
