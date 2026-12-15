import {
  PpeNextAction,
  PpeReplacementReason,
  type PpeReplacementRule,
} from '../ppe.types';
import {
  calculatePpeDueDates,
  evaluatePpeWorkflow,
  validatePpeReplacementReason,
  validatePpeReplacementRule,
} from './ppe-policy';

const rule = (
  overrides: Partial<PpeReplacementRule> = {},
): PpeReplacementRule => ({
  manufacturerIntervalDays: null,
  inspectionIntervalDays: null,
  replaceOnDamage: false,
  replaceOnLoss: false,
  replaceOnConditionChange: false,
  ...overrides,
});

describe('ppe policy', () => {
  it('requires at least one explicit replacement trigger', () => {
    expect(validatePpeReplacementRule(rule())).toContain(
      'Define al menos una regla de reposición para el elemento.',
    );
    expect(validatePpeReplacementRule(rule({ replaceOnDamage: true }))).toEqual(
      [],
    );
  });

  it.each([0, -1, 1.5])(
    'rejects an invalid interval of %s days',
    (interval) => {
      expect(
        validatePpeReplacementRule(
          rule({ manufacturerIntervalDays: interval }),
        ),
      ).toContain(
        'Los intervalos de reposición deben ser días enteros mayores que cero.',
      );
    },
  );

  it('accepts the minimum interval of one day', () => {
    expect(
      validatePpeReplacementRule(rule({ manufacturerIntervalDays: 1 })),
    ).toEqual([]);
  });

  it('calculates only manufacturer and inspection dates', () => {
    expect(
      calculatePpeDueDates(
        '2026-01-31',
        rule({
          manufacturerIntervalDays: 30,
          inspectionIntervalDays: 10,
          replaceOnDamage: true,
          replaceOnLoss: true,
          replaceOnConditionChange: true,
        }),
      ),
    ).toEqual({
      manufacturerDueOn: '2026-03-02',
      inspectionDueOn: '2026-02-10',
      nextDueOn: '2026-02-10',
    });
    expect(
      calculatePpeDueDates(
        '2026-01-31',
        rule({
          replaceOnDamage: true,
          replaceOnLoss: true,
          replaceOnConditionChange: true,
        }),
      ),
    ).toEqual({
      manufacturerDueOn: null,
      inspectionDueOn: null,
      nextDueOn: null,
    });
  });

  it('accepts a replacement reason only when the item rule enables it', () => {
    expect(
      validatePpeReplacementReason(
        PpeReplacementReason.DAMAGE,
        rule({ replaceOnDamage: true }),
      ),
    ).toEqual([]);
    expect(
      validatePpeReplacementReason(
        PpeReplacementReason.LOSS,
        rule({ replaceOnDamage: true }),
      ),
    ).toContain('La regla del elemento no contempla reposición por pérdida.');
  });

  it('checks manufacturer and inspection reasons independently', () => {
    const manufacturerRule = rule({ manufacturerIntervalDays: 30 });
    expect(
      validatePpeReplacementReason(
        PpeReplacementReason.MANUFACTURER,
        manufacturerRule,
      ),
    ).toEqual([]);
    expect(
      validatePpeReplacementReason(
        PpeReplacementReason.INSPECTION,
        manufacturerRule,
      ),
    ).toContain(
      'La regla del elemento no contempla reposición por resultado de inspección.',
    );

    const inspectionRule = rule({ inspectionIntervalDays: 15 });
    expect(
      validatePpeReplacementReason(
        PpeReplacementReason.INSPECTION,
        inspectionRule,
      ),
    ).toEqual([]);
    expect(
      validatePpeReplacementReason(
        PpeReplacementReason.MANUFACTURER,
        inspectionRule,
      ),
    ).toContain(
      'La regla del elemento no contempla reposición por indicación del fabricante.',
    );
  });

  it('selects one next action in operational priority order', () => {
    expect(
      evaluatePpeWorkflow({
        activeItemCount: 0,
        activeMatrixEntryCount: 0,
        overdueReplacementCount: 0,
        uncoveredWorkerCount: 0,
      }),
    ).toBe(PpeNextAction.REGISTER_ITEM);
    expect(
      evaluatePpeWorkflow({
        activeItemCount: 2,
        activeMatrixEntryCount: 0,
        overdueReplacementCount: 0,
        uncoveredWorkerCount: 0,
      }),
    ).toBe(PpeNextAction.DEFINE_MATRIX);
    expect(
      evaluatePpeWorkflow({
        activeItemCount: 2,
        activeMatrixEntryCount: 3,
        overdueReplacementCount: 1,
        uncoveredWorkerCount: 4,
      }),
    ).toBe(PpeNextAction.MANAGE_REPLACEMENT);
    expect(
      evaluatePpeWorkflow({
        activeItemCount: 2,
        activeMatrixEntryCount: 3,
        overdueReplacementCount: 0,
        uncoveredWorkerCount: 4,
      }),
    ).toBe(PpeNextAction.DELIVER_PPE);
    expect(
      evaluatePpeWorkflow({
        activeItemCount: 2,
        activeMatrixEntryCount: 3,
        overdueReplacementCount: 0,
        uncoveredWorkerCount: 1,
      }),
    ).toBe(PpeNextAction.DELIVER_PPE);
    expect(
      evaluatePpeWorkflow({
        activeItemCount: 2,
        activeMatrixEntryCount: 3,
        overdueReplacementCount: 0,
        uncoveredWorkerCount: 0,
      }),
    ).toBe(PpeNextAction.CURRENT);
  });
});
