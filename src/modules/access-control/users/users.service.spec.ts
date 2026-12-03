import { UsersService } from './users.service';

describe('UsersService', () => {
  const repository = { metadata: { name: 'User' }, findOne: jest.fn() };
  const companyRepository = { findOne: jest.fn() };
  const service = new UsersService(
    repository as never,
    companyRepository as never,
  );

  beforeEach(() => jest.clearAllMocks());

  it.each([
    ['email', () => service.findOneByEmail('admin@chronos.test')],
    ['id', () => service.findOneById('160c6f3d-d396-45e4-b62c-f97efc6d7953')],
  ])(
    'selects relation primary keys when loading a user by %s',
    async (_field, load) => {
      repository.findOne.mockResolvedValue({ id: 'user-id' });

      await load();

      expect(repository.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          select: expect.objectContaining({
            role: expect.objectContaining({
              rolePermissions: expect.objectContaining({
                id: true,
                permission: expect.objectContaining({ id: true }),
              }),
            }),
          }),
        }),
      );
    },
  );
});
