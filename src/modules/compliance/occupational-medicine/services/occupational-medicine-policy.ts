import {
  OccupationalMedicineActivityStatus,
  OccupationalMedicineNextAction,
  OccupationalMedicineSourceType,
} from '../occupational-medicine.types';

interface ActivityValidationInput {
  year: number;
  sourceType: OccupationalMedicineSourceType;
  sourceId: string | null;
  plannedOn: string;
  status: OccupationalMedicineActivityStatus;
  executedOn: string | null;
  result: string | null;
  hasOwnEvidence: boolean;
  hasLinkedEvidence: boolean;
}

interface PolicyError {
  field: string;
  message: string;
}

export function validateOccupationalMedicineActivity(
  input: ActivityValidationInput,
): PolicyError[] {
  const errors = [...validateSource(input), ...validatePlannedDate(input)];
  if (input.status !== OccupationalMedicineActivityStatus.COMPLETED) {
    return errors;
  }
  return [...errors, ...validateCompletion(input)];
}

function validateSource(input: ActivityValidationInput): PolicyError[] {
  return input.sourceId
    ? []
    : [
        {
          field: 'source_id',
          message:
            'Selecciona la prioridad o el riesgo que origina la actividad.',
        },
      ];
}

function validatePlannedDate(input: ActivityValidationInput): PolicyError[] {
  return belongsToYear(input.plannedOn, input.year)
    ? []
    : [
        {
          field: 'planned_on',
          message: 'La fecha programada debe pertenecer a la vigencia.',
        },
      ];
}

function validateCompletion(input: ActivityValidationInput): PolicyError[] {
  const errors = validateExecutionDate(input);
  if (!input.result?.trim()) {
    errors.push({
      field: 'result',
      message: 'Describe el resultado obtenido.',
    });
  }
  if (!input.hasOwnEvidence && !input.hasLinkedEvidence) {
    errors.push({
      field: 'evidence',
      message: 'Adjunta un soporte o vincula una evidencia existente.',
    });
  }
  return errors;
}

function validateExecutionDate(input: ActivityValidationInput): PolicyError[] {
  if (!input.executedOn) {
    return [
      {
        field: 'executed_on',
        message: 'Indica cuándo se ejecutó la actividad.',
      },
    ];
  }
  const errors: PolicyError[] = [];
  if (!belongsToYear(input.executedOn, input.year)) {
    errors.push({
      field: 'executed_on',
      message: 'La fecha de ejecución debe pertenecer a la vigencia.',
    });
  }
  if (input.executedOn < input.plannedOn) {
    errors.push({
      field: 'executed_on',
      message: 'La ejecución no puede ser anterior a la fecha programada.',
    });
  }
  return errors;
}

interface WorkflowActivity {
  id: string;
  plannedOn: string;
  status: OccupationalMedicineActivityStatus;
}

interface WorkflowInput {
  sourceCount: number;
  activities: WorkflowActivity[];
  today: string;
}

export interface OccupationalMedicineWorkflow {
  nextAction: OccupationalMedicineNextAction;
  total: number;
  planned: number;
  completed: number;
  overdue: number;
  completionPercentage: number;
}

export function evaluateOccupationalMedicineWorkflow(
  input: WorkflowInput,
): OccupationalMedicineWorkflow {
  const active = input.activities.filter(
    (activity) =>
      activity.status !== OccupationalMedicineActivityStatus.CANCELLED,
  );
  const planned = active.filter(
    (activity) =>
      activity.status === OccupationalMedicineActivityStatus.PLANNED,
  );
  const completed = active.filter(
    (activity) =>
      activity.status === OccupationalMedicineActivityStatus.COMPLETED,
  );
  const overdue = planned.filter(
    (activity) => activity.plannedOn < input.today,
  );
  const nextAction: OccupationalMedicineNextAction =
    input.sourceCount === 0
      ? 'review_sources'
      : active.length === 0
        ? 'plan_activity'
        : overdue.length > 0
          ? 'record_execution'
          : planned.length > 0
            ? 'follow_up'
            : 'documented';

  return {
    nextAction,
    total: active.length,
    planned: planned.length,
    completed: completed.length,
    overdue: overdue.length,
    completionPercentage: active.length
      ? Math.round((completed.length / active.length) * 100)
      : 0,
  };
}

function belongsToYear(value: string, year: number): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && value.startsWith(`${year}-`);
}
