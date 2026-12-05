import {
  CoexistenceElectionMode,
  CoexistencePeriodStatus,
  evaluateCoexistenceQuorum,
  generateCoexistenceMeetingDates,
  getCoexistenceSeatRequirement,
  getNextCoexistenceStage,
} from './coexistence.types';

describe('Workplace coexistence committee policy', () => {
  describe('getCoexistenceSeatRequirement', () => {
    it.each([
      [1, 1, 0],
      [4, 1, 0],
      [6, 1, 1],
      [19, 1, 1],
      [21, 2, 2],
      [50, 2, 2],
    ])(
      'resolves %i workers to %i principal(s) and %i substitute(s) per representation',
      (headcount, principals, substitutes) => {
        expect(getCoexistenceSeatRequirement(headcount)).toEqual({
          kind: 'defined',
          principalsPerRepresentation: principals,
          substitutesPerRepresentation: substitutes,
        });
      },
    );

    it.each([5, 20])(
      'requires professional validation for the unresolved boundary at %i workers',
      (headcount) => {
        expect(getCoexistenceSeatRequirement(headcount)).toEqual({
          kind: 'manual',
          principalsPerRepresentation: null,
          substitutesPerRepresentation: null,
        });
      },
    );

    it.each([0, 51])(
      'rejects a census outside Article 9 at %i workers',
      (headcount) => {
        expect(() => getCoexistenceSeatRequirement(headcount)).toThrow(
          'El alcance debe tener entre 1 y 50 trabajadores para este ciclo del artículo 9.',
        );
      },
    );
  });

  describe('getNextCoexistenceStage', () => {
    it('moves a managed election through call and secret voting', () => {
      expect(
        getNextCoexistenceStage(
          CoexistencePeriodStatus.DRAFT,
          CoexistenceElectionMode.MANAGED,
        ),
      ).toBe(CoexistencePeriodStatus.CALL_OPEN);
      expect(
        getNextCoexistenceStage(
          CoexistencePeriodStatus.CALL_OPEN,
          CoexistenceElectionMode.MANAGED,
        ),
      ).toBe(CoexistencePeriodStatus.VOTING_OPEN);
      expect(
        getNextCoexistenceStage(
          CoexistencePeriodStatus.VOTING_OPEN,
          CoexistenceElectionMode.MANAGED,
        ),
      ).toBe(CoexistencePeriodStatus.SCRUTINY);
    });

    it('moves an external election directly from call to scrutiny', () => {
      expect(
        getNextCoexistenceStage(
          CoexistencePeriodStatus.CALL_OPEN,
          CoexistenceElectionMode.EXTERNAL,
        ),
      ).toBe(CoexistencePeriodStatus.SCRUTINY);
    });
  });

  describe('monthly operation', () => {
    it('keeps the preferred day and clamps short months through the term', () => {
      expect(
        generateCoexistenceMeetingDates('2027-01-31', '2027-05-15'),
      ).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
    });

    it('requires half plus one of principal seats with no second-call fallback', () => {
      expect(evaluateCoexistenceQuorum(4, 3)).toEqual({
        required: 3,
        present: 3,
        met: true,
      });
      expect(evaluateCoexistenceQuorum(4, 2)).toEqual({
        required: 3,
        present: 2,
        met: false,
      });
    });

    it('rejects invalid principal or attendance counts', () => {
      expect(() => evaluateCoexistenceQuorum(0, 0)).toThrow(
        'El comité debe tener integrantes principales para calcular el cuórum.',
      );
      expect(() => evaluateCoexistenceQuorum(4, 5)).toThrow(
        'La asistencia efectiva no puede superar los puestos principales.',
      );
    });
  });
});
