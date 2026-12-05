import { getMetadataArgsStorage } from 'typeorm';
import { CoexistenceBallot } from './coexistence-ballot.entity';

describe('CoexistenceBallot privacy metadata', () => {
  it('does not persist a timestamp that can correlate a ballot with participation', () => {
    const properties = getMetadataArgsStorage()
      .columns.filter((column) => column.target === CoexistenceBallot)
      .map((column) => column.propertyName);

    expect(properties).toEqual(['id', 'periodId', 'candidateId', 'ballotKey']);
    expect(properties).not.toContain('castAt');
    expect(properties).not.toContain('createdAt');
  });
});
