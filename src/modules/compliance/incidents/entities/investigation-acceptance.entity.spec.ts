import { getMetadataArgsStorage } from 'typeorm';
import { InvestigationAcceptance } from './investigation-acceptance.entity';

describe('InvestigationAcceptance entity metadata', () => {
  it.each(['delegationReference', 'tokenHash'])(
    'maps nullable string column %s explicitly as varchar',
    (propertyName) => {
      const column = getMetadataArgsStorage().columns.find(
        (metadata) =>
          metadata.target === InvestigationAcceptance &&
          metadata.propertyName === propertyName,
      );

      expect(column?.options.type).toBe('varchar');
    },
  );
});
