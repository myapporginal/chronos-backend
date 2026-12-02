import { getMetadataArgsStorage } from 'typeorm';
import { Employee } from './employee.entity';

describe('Employee entity metadata', () => {
  for (const propertyName of [
    'email',
    'phone',
    'epsName',
    'afpName',
    'arlName',
  ]) {
    it(`declares ${propertyName} as varchar instead of relying on nullable union inference`, () => {
      const column = getMetadataArgsStorage().columns.find(
        (metadata) =>
          metadata.target === Employee &&
          metadata.propertyName === propertyName,
      );

      expect(column?.options.type).toBe('varchar');
    });
  }
});
