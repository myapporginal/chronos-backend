import { getMetadataArgsStorage } from 'typeorm';
import { CoexistenceCommitment } from './coexistence-commitment.entity';

describe('CoexistenceCommitment entity metadata', () => {
  it('maps followUps to the existing follow_ups database column', () => {
    const column = getMetadataArgsStorage().columns.find(
      (metadata) =>
        metadata.target === CoexistenceCommitment &&
        metadata.propertyName === 'followUps',
    );

    expect(column?.options.name).toBe('follow_ups');
  });
});
