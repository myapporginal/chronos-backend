import {
  EMERGENCY_PLAN_COMPONENTS,
  evaluateEmergencyPlanWorkflow,
  validateDisseminationCoverage,
  validateComponentReview,
  validatePublicationReadiness,
} from './emergency-plan-policy';
import {
  EmergencyPlanComponentState,
  EmergencyPlanNextAction,
} from '../emergency-plan.types';

describe('emergency plan policy', () => {
  it('defines the thirteen minimum components once', () => {
    expect(EMERGENCY_PLAN_COMPONENTS).toHaveLength(13);
    expect(
      new Set(EMERGENCY_PLAN_COMPONENTS.map(({ code }) => code)).size,
    ).toBe(13);
    expect(EMERGENCY_PLAN_COMPONENTS.map(({ code }) => code)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13,
    ]);
  });

  it('requires a document reference only when the component is included in the PDF', () => {
    expect(
      validateComponentReview({
        state: EmergencyPlanComponentState.INCLUDED,
        documentReference: '',
        supportReference: null,
      }),
    ).toEqual([
      'Indica en qué sección o página del plan aparece el componente.',
    ]);
    expect(
      validateComponentReview({
        state: EmergencyPlanComponentState.MISSING,
        documentReference: null,
        supportReference: null,
      }),
    ).toEqual([]);
    expect(
      validateComponentReview({
        state: EmergencyPlanComponentState.INCLUDED,
        documentReference: null,
        supportReference: null,
      }),
    ).toHaveLength(1);
    expect(
      validateComponentReview({
        state: EmergencyPlanComponentState.INCLUDED,
        documentReference: 'Capítulo 2',
        supportReference: null,
      }),
    ).toEqual([]);
  });

  it('requires the linked evidence reference only for linked components', () => {
    expect(
      validateComponentReview({
        state: EmergencyPlanComponentState.LINKED,
        documentReference: null,
        supportReference: null,
      }),
    ).toHaveLength(1);
    expect(
      validateComponentReview({
        state: EmergencyPlanComponentState.LINKED,
        documentReference: null,
        supportReference: 'Matriz de amenazas v3',
      }),
    ).toEqual([]);
  });

  it.each([
    [{ hasPlan: false }, EmergencyPlanNextAction.CREATE_PLAN],
    [
      { hasPlan: true, hasDocument: false },
      EmergencyPlanNextAction.UPLOAD_DOCUMENT,
    ],
    [
      { hasDocument: true, reviewedComponentCount: 12 },
      EmergencyPlanNextAction.REVIEW_CONTENT,
    ],
    [
      { reviewedComponentCount: 13, coverageCount: 0 },
      EmergencyPlanNextAction.DEFINE_COVERAGE,
    ],
    [
      { coverageCount: 1, isPublished: false },
      EmergencyPlanNextAction.PUBLISH_PLAN,
    ],
    [
      { isPublished: true, disseminationCount: 0 },
      EmergencyPlanNextAction.REGISTER_DISSEMINATION,
    ],
    [
      { disseminationCount: 1, pendingPeopleCount: 2 },
      EmergencyPlanNextAction.COVER_PENDING_PEOPLE,
    ],
    [
      { disseminationCount: 1, pendingPeopleCount: 1 },
      EmergencyPlanNextAction.COVER_PENDING_PEOPLE,
    ],
    [{ pendingPeopleCount: 0 }, EmergencyPlanNextAction.CURRENT],
  ])('returns the first unfinished action', (partial, expected) => {
    const input = {
      hasPlan: true,
      hasDocument: true,
      reviewedComponentCount: 13,
      coverageCount: 1,
      isPublished: true,
      disseminationCount: 1,
      pendingPeopleCount: 0,
      ...partial,
    };

    expect(evaluateEmergencyPlanWorkflow(input)).toBe(expected);
  });

  it('allows visible missing components but requires every component to be reviewed', () => {
    expect(
      validatePublicationReadiness({
        hasDocument: true,
        componentCodes: EMERGENCY_PLAN_COMPONENTS.map(({ code }) => code),
        coverageCount: 1,
      }),
    ).toEqual([]);
    expect(
      validatePublicationReadiness({
        hasDocument: true,
        componentCodes: [1, 2],
        coverageCount: 1,
      }),
    ).toContainEqual({
      field: 'components',
      message: 'Revisa los 13 componentes antes de publicar el plan.',
    });
    expect(
      validatePublicationReadiness({
        hasDocument: true,
        componentCodes: [
          ...EMERGENCY_PLAN_COMPONENTS.map(({ code }) => code),
          14,
        ],
        coverageCount: 1,
      }),
    ).toContainEqual({
      field: 'components',
      message: 'Revisa los 13 componentes antes de publicar el plan.',
    });
    expect(
      validatePublicationReadiness({
        hasDocument: true,
        componentCodes: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14],
        coverageCount: 1,
      }),
    ).toContainEqual({
      field: 'components',
      message: 'Revisa los 13 componentes antes de publicar el plan.',
    });
  });

  it('checks nominal attendance against each center and shift target', () => {
    expect(
      validateDisseminationCoverage(
        [
          {
            key: 'main-day',
            employeeTarget: 2,
            contractorTarget: 1,
          },
        ],
        [
          { coverageKey: 'main-day', workerType: 'employee' },
          { coverageKey: 'main-day', workerType: 'contractor' },
        ],
      ),
    ).toEqual([]);
    expect(
      validateDisseminationCoverage(
        [
          {
            key: 'main-day',
            employeeTarget: 1,
            contractorTarget: 0,
          },
        ],
        [
          { coverageKey: 'main-day', workerType: 'employee' },
          { coverageKey: 'main-day', workerType: 'employee' },
        ],
      ),
    ).toContainEqual({
      field: 'attendee_ids',
      message:
        'La asistencia no puede superar la población objetivo del centro y turno.',
    });
  });

  it('distinguishes employee and contractor targets and rejects unknown coverage', () => {
    const employee = {
      coverageKey: 'main-day',
      workerType: 'employee' as const,
    };
    const contractor = {
      coverageKey: 'main-day',
      workerType: 'contractor' as const,
    };
    expect(
      validateDisseminationCoverage(
        [{ key: 'main-day', employeeTarget: 1, contractorTarget: 0 }],
        [employee],
      ),
    ).toEqual([]);
    expect(
      validateDisseminationCoverage(
        [{ key: 'main-day', employeeTarget: 0, contractorTarget: 1 }],
        [contractor],
      ),
    ).toEqual([]);
    expect(
      validateDisseminationCoverage(
        [{ key: 'main-day', employeeTarget: 0, contractorTarget: 0 }],
        [contractor],
      ),
    ).toHaveLength(1);
    expect(
      validateDisseminationCoverage(
        [{ key: 'main-day', employeeTarget: 1, contractorTarget: 0 }],
        [{ coverageKey: 'other-shift', workerType: 'employee' }],
      ),
    ).toHaveLength(1);
  });
});
