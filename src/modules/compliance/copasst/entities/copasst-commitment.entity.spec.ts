import { getMetadataArgsStorage } from 'typeorm';
import { CopasstCommitment } from './copasst-commitment.entity';

describe('CopasstCommitment entity metadata', () => {
  it('maps followUps to the existing follow_ups database column', () => {
    const column = getMetadataArgsStorage().columns.find(
      (metadata) =>
        metadata.target === CopasstCommitment &&
        metadata.propertyName === 'followUps',
    );

    expect(column?.options.name).toBe('follow_ups');
  });
});
