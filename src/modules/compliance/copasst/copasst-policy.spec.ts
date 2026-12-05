import {
  CopasstElectionMode,
  CopasstPeriodStatus,
  getCopasstSeatRequirement,
  getNextCopasstStage,
} from './copasst.types';

describe('COPASST policy', () => {
  describe('getCopasstSeatRequirement', () => {
    it.each([
      [11, 1],
      [49, 1],
      [50, 2],
    ])(
      'requires %i representative seat(s) at headcount %i',
      (headcount, seats) => {
        expect(getCopasstSeatRequirement(headcount)).toEqual({
          principalsPerRepresentation: seats,
          substitutesPerRepresentation: seats,
        });
      },
    );

    it('rejects a census outside the Article 9 range', () => {
      expect(() => getCopasstSeatRequirement(10)).toThrow(
        'El COPASST del artículo 9 requiere al menos 11 trabajadores.',
      );
    });
  });

  describe('getNextCopasstStage', () => {
    it('moves a managed election through call and voting', () => {
      expect(
        getNextCopasstStage(
          CopasstPeriodStatus.DRAFT,
          CopasstElectionMode.MANAGED,
        ),
      ).toBe(CopasstPeriodStatus.CALL_OPEN);
      expect(
        getNextCopasstStage(
          CopasstPeriodStatus.CALL_OPEN,
          CopasstElectionMode.MANAGED,
        ),
      ).toBe(CopasstPeriodStatus.VOTING_OPEN);
      expect(
        getNextCopasstStage(
          CopasstPeriodStatus.VOTING_OPEN,
          CopasstElectionMode.MANAGED,
        ),
      ).toBe(CopasstPeriodStatus.SCRUTINY);
    });

    it('moves an external election from call directly to scrutiny', () => {
      expect(
        getNextCopasstStage(
          CopasstPeriodStatus.CALL_OPEN,
          CopasstElectionMode.EXTERNAL,
        ),
      ).toBe(CopasstPeriodStatus.SCRUTINY);
    });
  });
});
