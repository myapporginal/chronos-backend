import {
  brigadeAssignmentKey,
  evaluateBrigadeAssignmentReadiness,
  evaluateBrigadeCoverage,
  evaluateBrigadeWorkflow,
  validateBrigadeFormalization,
} from './emergency-brigade-policy';
import {
  BrigadeCapability,
  BrigadeReadinessState,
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

  const readinessInput = (
    changes: Partial<
      Parameters<typeof evaluateBrigadeAssignmentReadiness>[0]
    > = {},
  ): Parameters<typeof evaluateBrigadeAssignmentReadiness>[0] => ({
    today: '2026-12-18',
    warningDays: 30,
    requirement: {
      trainingId: 'training-1',
      trainingValidityDays: 365,
      individualPpeItemIds: ['ppe-1'],
      collectiveAssetIds: ['asset-1'],
    },
    training: {
      completedOn: '2026-06-01',
      attended: true,
      evaluationResult: 'passed',
    },
    individualEquipment: [
      { itemId: 'ppe-1', status: 'active', dueOn: '2027-06-01' },
    ],
    collectiveEquipment: [
      { assetId: 'asset-1', status: 'active', maintenanceState: 'current' },
    ],
    ...changes,
  });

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
    const readyKeys = new Set([
      brigadeAssignmentKey(member.key, requirement.key),
      brigadeAssignmentKey(retired.key, requirement.key),
    ]);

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
    const members = [member, 2, 3].map((item) =>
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
      new Set(
        members.map(({ key }) => brigadeAssignmentKey(key, requirement.key)),
      ),
    );

    expect(gap.assignedGap).toBe(0);
    expect(gap.operationalGap).toBe(0);
  });

  it('evalúa la preparación por capacidad sin bloquear otras capacidades vigentes', () => {
    const fireRequirement = {
      ...requirement,
      key: 'center-1:day:fire-control',
      capability: BrigadeCapability.FIRE_CONTROL,
      requiredCount: 1,
    };
    const multiCapabilityMember = {
      ...member,
      capabilities: [
        BrigadeCapability.FIRST_AID,
        BrigadeCapability.FIRE_CONTROL,
      ],
    };

    const gaps = evaluateBrigadeCoverage(
      [requirement, fireRequirement],
      [multiCapabilityMember],
      new Set([brigadeAssignmentKey(member.key, requirement.key)]),
    );

    expect(gaps[0].operationalCount).toBe(1);
    expect(gaps[1].operationalCount).toBe(0);
  });

  it('distingue formación, evaluación y dotación faltantes desde sus fuentes canónicas', () => {
    const readiness = evaluateBrigadeAssignmentReadiness({
      today: '2026-12-18',
      warningDays: 30,
      requirement: {
        trainingId: 'training-1',
        trainingValidityDays: 365,
        individualPpeItemIds: ['ppe-1'],
        collectiveAssetIds: ['asset-1'],
      },
      training: {
        completedOn: '2025-12-01',
        attended: true,
        evaluationResult: 'failed',
      },
      individualEquipment: [
        { itemId: 'ppe-1', status: 'active', dueOn: '2026-12-01' },
      ],
      collectiveEquipment: [
        { assetId: 'asset-1', status: 'active', maintenanceState: 'overdue' },
      ],
    });

    expect(readiness.state).toBe(BrigadeReadinessState.GAPS);
    expect(readiness.missingEvidence).toEqual([
      'training',
      'evaluation',
      'individual_equipment',
      'collective_equipment',
    ]);
  });

  it('marca próximo a vencer sin convertirlo en vacío operativo', () => {
    const readiness = evaluateBrigadeAssignmentReadiness({
      today: '2026-12-18',
      warningDays: 30,
      requirement: {
        trainingId: 'training-1',
        trainingValidityDays: 365,
        individualPpeItemIds: ['ppe-1'],
        collectiveAssetIds: ['asset-1'],
      },
      training: {
        completedOn: '2026-01-10',
        attended: true,
        evaluationResult: 'passed',
      },
      individualEquipment: [
        { itemId: 'ppe-1', status: 'active', dueOn: '2027-01-05' },
      ],
      collectiveEquipment: [
        { assetId: 'asset-1', status: 'active', maintenanceState: 'due_soon' },
      ],
    });

    expect(readiness.state).toBe(BrigadeReadinessState.EXPIRING_SOON);
    expect(readiness.missingEvidence).toEqual([]);
    expect(readiness.isOperational).toBe(true);
  });

  it('considera vigente la formación y el EPP que vencen en la fecha de evaluación', () => {
    const readiness = evaluateBrigadeAssignmentReadiness(
      readinessInput({
        requirement: {
          trainingId: 'training-1',
          trainingValidityDays: 0,
          individualPpeItemIds: ['ppe-1'],
          collectiveAssetIds: ['asset-1'],
        },
        training: {
          completedOn: '2026-12-18',
          attended: true,
          evaluationResult: 'passed',
        },
        individualEquipment: [
          { itemId: 'ppe-1', status: 'active', dueOn: '2026-12-18' },
        ],
      }),
    );

    expect(readiness.missingEvidence).toEqual([]);
    expect(readiness.isOperational).toBe(true);
  });

  it('marca como próximo a vencer el límite exacto de advertencia', () => {
    const readiness = evaluateBrigadeAssignmentReadiness(
      readinessInput({
        requirement: {
          trainingId: 'training-1',
          trainingValidityDays: 30,
          individualPpeItemIds: ['ppe-1'],
          collectiveAssetIds: ['asset-1'],
        },
        training: {
          completedOn: '2026-12-18',
          attended: true,
          evaluationResult: 'passed',
        },
        individualEquipment: [
          { itemId: 'ppe-1', status: 'active', dueOn: '2027-06-01' },
        ],
      }),
    );

    expect(readiness.state).toBe(BrigadeReadinessState.EXPIRING_SOON);
  });

  it('distingue el próximo vencimiento del EPP sin depender de otras evidencias', () => {
    const readiness = evaluateBrigadeAssignmentReadiness(
      readinessInput({
        individualEquipment: [
          { itemId: 'ppe-1', status: 'active', dueOn: '2027-01-17' },
        ],
      }),
    );

    expect(readiness.state).toBe(BrigadeReadinessState.EXPIRING_SOON);
  });

  it('distingue el mantenimiento próximo sin depender de otros vencimientos', () => {
    const readiness = evaluateBrigadeAssignmentReadiness(
      readinessInput({
        collectiveEquipment: [
          {
            assetId: 'asset-1',
            status: 'active',
            maintenanceState: 'due_soon',
          },
        ],
      }),
    );

    expect(readiness.state).toBe(BrigadeReadinessState.EXPIRING_SOON);
  });

  it('mantiene listo cuando ninguna evidencia está próxima a vencer', () => {
    const readiness = evaluateBrigadeAssignmentReadiness(readinessInput());

    expect(readiness).toEqual({
      state: BrigadeReadinessState.READY,
      missingEvidence: [],
      isOperational: true,
    });
  });

  it('reporta formación y evaluación cuando no existe registro de capacitación', () => {
    const readiness = evaluateBrigadeAssignmentReadiness(
      readinessInput({ training: null }),
    );

    expect(readiness).toEqual({
      state: BrigadeReadinessState.GAPS,
      missingEvidence: ['training', 'evaluation'],
      isOperational: false,
    });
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
