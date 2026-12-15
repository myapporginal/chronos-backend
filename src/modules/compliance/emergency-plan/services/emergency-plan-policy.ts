import {
  EmergencyPlanComponentDefinition,
  EmergencyPlanComponentState,
  EmergencyPlanNextAction,
  EmergencyPlanWorkflowInput,
} from '../emergency-plan.types';

export const EMERGENCY_PLAN_COMPONENTS: readonly EmergencyPlanComponentDefinition[] =
  [
    { code: 1, title: 'Identificación de amenazas' },
    { code: 2, title: 'Recursos y capacidades disponibles' },
    { code: 3, title: 'Análisis de vulnerabilidad' },
    { code: 4, title: 'Valoración de los riesgos' },
    { code: 5, title: 'Procedimientos de prevención y control' },
    { code: 6, title: 'Respuesta ante eventos' },
    { code: 7, title: 'Recursos para programas y acciones' },
    { code: 8, title: 'Reducción de vulnerabilidad y evacuación' },
    { code: 9, title: 'Información, capacitación y entrenamiento' },
    { code: 10, title: 'Simulacros anuales' },
    { code: 11, title: 'Brigada de emergencias' },
    { code: 12, title: 'Inspección de equipos de emergencia' },
    { code: 13, title: 'Planes de ayuda mutua' },
  ];

interface ComponentReviewInput {
  state: EmergencyPlanComponentState;
  documentReference: string | null;
  supportReference: string | null;
}

interface PolicyError {
  field: string;
  message: string;
}

interface PublicationReadinessInput {
  hasDocument: boolean;
  componentCodes: number[];
  coverageCount: number;
}

interface DisseminationCoverageInput {
  key: string;
  employeeTarget: number;
  contractorTarget: number;
}

interface DisseminationAttendeeInput {
  coverageKey: string;
  workerType: 'employee' | 'contractor';
}

export function validateComponentReview(input: ComponentReviewInput): string[] {
  if (
    input.state === EmergencyPlanComponentState.INCLUDED &&
    !input.documentReference?.trim()
  ) {
    return ['Indica en qué sección o página del plan aparece el componente.'];
  }
  if (
    input.state === EmergencyPlanComponentState.LINKED &&
    !input.supportReference?.trim()
  ) {
    return ['Indica el registro o evidencia vinculada al componente.'];
  }
  return [];
}

export function evaluateEmergencyPlanWorkflow(
  input: EmergencyPlanWorkflowInput,
): EmergencyPlanNextAction {
  if (!input.hasPlan) return EmergencyPlanNextAction.CREATE_PLAN;
  if (!input.hasDocument) return EmergencyPlanNextAction.UPLOAD_DOCUMENT;
  if (input.reviewedComponentCount < EMERGENCY_PLAN_COMPONENTS.length) {
    return EmergencyPlanNextAction.REVIEW_CONTENT;
  }
  if (input.coverageCount === 0) {
    return EmergencyPlanNextAction.DEFINE_COVERAGE;
  }
  if (!input.isPublished) return EmergencyPlanNextAction.PUBLISH_PLAN;
  if (input.disseminationCount === 0) {
    return EmergencyPlanNextAction.REGISTER_DISSEMINATION;
  }
  if (input.pendingPeopleCount > 0) {
    return EmergencyPlanNextAction.COVER_PENDING_PEOPLE;
  }
  return EmergencyPlanNextAction.CURRENT;
}

export function validatePublicationReadiness(
  input: PublicationReadinessInput,
): PolicyError[] {
  const errors: PolicyError[] = [];
  if (!input.hasDocument) {
    errors.push({
      field: 'file',
      message: 'Adjunta el PDF final antes de publicar el plan.',
    });
  }
  const reviewedCodes = new Set(input.componentCodes);
  if (
    EMERGENCY_PLAN_COMPONENTS.some(({ code }) => !reviewedCodes.has(code)) ||
    reviewedCodes.size !== EMERGENCY_PLAN_COMPONENTS.length
  ) {
    errors.push({
      field: 'components',
      message: 'Revisa los 13 componentes antes de publicar el plan.',
    });
  }
  if (input.coverageCount === 0) {
    errors.push({
      field: 'coverage',
      message: 'Define al menos un centro y turno cubierto por el plan.',
    });
  }
  return errors;
}

export function validateDisseminationCoverage(
  coverage: DisseminationCoverageInput[],
  attendees: DisseminationAttendeeInput[],
): PolicyError[] {
  const targets = new Map(coverage.map((item) => [item.key, item]));
  const reached = new Map<string, { employees: number; contractors: number }>();
  for (const attendee of attendees) {
    let count = reached.get(attendee.coverageKey);
    if (!count) count = { employees: 0, contractors: 0 };
    if (attendee.workerType === 'employee') count.employees += 1;
    else count.contractors += 1;
    reached.set(attendee.coverageKey, count);
  }
  const exceedsTarget = [...reached].some(([key, count]) => {
    const target = targets.get(key);
    return (
      !target ||
      count.employees > target.employeeTarget ||
      count.contractors > target.contractorTarget
    );
  });
  return exceedsTarget
    ? [
        {
          field: 'attendee_ids',
          message:
            'La asistencia no puede superar la población objetivo del centro y turno.',
        },
      ]
    : [];
}
