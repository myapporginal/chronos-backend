import {
  evaluateBrigadeCoverage,
  evaluateBrigadeWorkflow,
  validateBrigadeFormalization,
} from './emergency-brigade-policy';
import {
  BrigadeCapability,
  BrigadeMemberStatus,
  EmergencyBrigadeNextAction,
} from '../emergency-brigade.types';

describe('emergency brigade policy', () => {
  const requirement = {
    key: 'center-1:day:first-aid',
    workCenterId: 'center-1',
    shiftName: 'Diurno',
    capability: BrigadeCapability.FIRST_AID,
    requiredCount: 2,
  };

  const member = {
    key: 'employee-1:center-1:day',
    employeeId: 'employee-1',
    workCenterId: 'center-1',
    shiftName: 'Diurno',
    capabilities: [BrigadeCapability.FIRST_AID],
    status: BrigadeMemberStatus.ACTIVE,
  };

  it('separa personas asignadas de personas operativamente preparadas', () => {
    const [gap] = evaluateBrigadeCoverage(
      [requirement],
      [member],
      new Set<string>(),
    );

    expect(gap).toEqual({
      requirementKey: requirement.key,
      requiredCount: 2,
      assignedCount: 1,
      operationalCount: 0,
      assignedGap: 1,
      operationalGap: 2,
    });
  });

  it('solo cuenta integrantes activos y preparados para la cobertura operativa', () => {
    const retired = {
      ...member,
      key: 'retired',
      status: BrigadeMemberStatus.RETIRED,
    };
    const readyKeys = new Set([member.key, retired.key]);

    const [gap] = evaluateBrigadeCoverage(
      [requirement],
      [member, retired],
      readyKeys,
    );

    expect(gap.assignedCount).toBe(1);
    expect(gap.operationalCount).toBe(1);
    expect(gap.operationalGap).toBe(1);
  });

  it('mantiene los vacíos en cero cuando la cobertura supera lo requerido', () => {
    const members = [member, 2, 3].map((item, index) =>
      typeof item === 'number'
        ? {
            ...member,
            key: `employee-${item}:center-1:day`,
            employeeId: `employee-${item}`,
          }
        : item,
    );
    const [gap] = evaluateBrigadeCoverage(
      [requirement],
      members,
      new Set(members.map(({ key }) => key)),
    );

    expect(gap.assignedGap).toBe(0);
    expect(gap.operationalGap).toBe(0);
  });

  it('permite formalizar con vacíos operativos si existe composición verificable', () => {
    expect(
      validateBrigadeFormalization({
        hasPublishedPlan: true,
        hasDocument: true,
        requirementCount: 1,
        activeMemberCount: 1,
      }),
    ).toEqual([]);
  });

  it('no permite formalizar sin plan, documento, cobertura o integrantes activos', () => {
    expect(
      validateBrigadeFormalization({
        hasPublishedPlan: false,
        hasDocument: false,
        requirementCount: 0,
        activeMemberCount: 0,
      }),
    ).toEqual([
      {
        field: 'plan_version_id',
        message: 'Vincula un plan de emergencias publicado.',
      },
      {
        field: 'document',
        message: 'Adjunta el documento de conformación en PDF.',
      },
      {
        field: 'coverage_requirements',
        message: 'Define al menos una cobertura requerida.',
      },
      { field: 'members', message: 'Registra al menos un integrante activo.' },
    ]);
  });

  it('prioriza completar la conformación antes de enlazar evidencias operativas', () => {
    expect(
      evaluateBrigadeWorkflow({
        hasVersion: true,
        requirementCount: 1,
        activeMemberCount: 1,
        hasDocument: true,
        isFormalized: true,
        operationalGapCount: 2,
      }),
    ).toBe(EmergencyBrigadeNextAction.LINK_EVIDENCE);
  });

  it('solo queda lista para revisar cuando no existen vacíos operativos', () => {
    expect(
      evaluateBrigadeWorkflow({
        hasVersion: true,
        requirementCount: 1,
        activeMemberCount: 1,
        hasDocument: true,
        isFormalized: true,
        operationalGapCount: 0,
      }),
    ).toBe(EmergencyBrigadeNextAction.READY_TO_REVIEW);
  });
});
