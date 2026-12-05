import { PERMISSIONS_KEY } from '@common/decorators/require-permissions.decorator';
import { CoexistenceController } from './coexistence.controller';

describe('CoexistenceController permissions', () => {
  it('requires confidential committee access instead of general compliance access', () => {
    expect(
      Reflect.getMetadata(
        PERMISSIONS_KEY,
        CoexistenceController.prototype.overview,
      ),
    ).toEqual(['view:confidential-committees:own-company']);
    expect(
      Reflect.getMetadata(
        PERMISSIONS_KEY,
        CoexistenceController.prototype.create,
      ),
    ).toEqual(['save:confidential-committees:own-company']);
  });
});
