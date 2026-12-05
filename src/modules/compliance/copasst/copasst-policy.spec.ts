import {
  evaluateCopasstQuorum,
  generateMonthlyMeetingDates,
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

  describe('monthly meeting calendar', () => {
    it('preserves the preferred day and clamps short months without drifting', () => {
      expect(
        generateMonthlyMeetingDates('2027-01-31T14:00:00.000Z', '2027-05-30'),
      ).toEqual([
        '2027-01-31T14:00:00.000Z',
        '2027-02-28T14:00:00.000Z',
        '2027-03-31T14:00:00.000Z',
        '2027-04-30T14:00:00.000Z',
      ]);
    });

    it('rejects a first meeting outside the committee term', () => {
      expect(() =>
        generateMonthlyMeetingDates('2027-06-01T14:00:00.000Z', '2027-05-31'),
      ).toThrow('La primera reunión debe estar dentro del período COPASST.');
    });
  });

  describe('meeting quorum', () => {
    it('requires half plus one of principal seats at the scheduled time', () => {
      expect(evaluateCopasstQuorum(4, 2, 0)).toEqual({
        valid: false,
        rule: 'first_call',
        required: 3,
      });
      expect(evaluateCopasstQuorum(4, 3, 0)).toEqual({
        valid: true,
        rule: 'first_call',
        required: 3,
      });
    });

    it('allows the members present only after thirty minutes', () => {
      expect(evaluateCopasstQuorum(4, 1, 29)).toEqual({
        valid: false,
        rule: 'first_call',
        required: 3,
      });
      expect(evaluateCopasstQuorum(4, 1, 30)).toEqual({
        valid: true,
        rule: 'second_call',
        required: 1,
      });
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
