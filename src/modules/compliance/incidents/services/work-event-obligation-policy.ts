import {
  AccidentSeverity,
  FieldIssue,
  ReportRecipient,
  WorkEventType,
} from '../types/work-event.types';
import { addBusinessDays, addCalendarDays } from './colombian-legal-calendar';

export interface WorkEventShape {
  type: WorkEventType;
  occurredOn: string | null;
  diagnosisReceivedOn: string | null;
  accidentSeverity: AccidentSeverity | null;
}

export interface WorkEventObligations {
  anchorDate: string;
  reportRecipients: ReportRecipient[];
  reportDueOn: string | null;
  investigationDueOn: string;
}

export function buildWorkEventObligations(
  input: WorkEventShape,
  workingWeekdays = [1, 2, 3, 4, 5],
): WorkEventObligations {
  const issues = validateWorkEventShape(input);
  if (issues.length > 0) {
    throw new Error(issues.map((issue) => issue.message).join(' '));
  }

  const anchorDate =
    input.type === WorkEventType.OCCUPATIONAL_DISEASE
      ? input.diagnosisReceivedOn!
      : input.occurredOn!;
  const reportRecipients = recipientsFor(input.type, input.accidentSeverity);

  return {
    anchorDate,
    reportRecipients,
    reportDueOn:
      reportRecipients.length === 0
        ? null
        : addBusinessDays(anchorDate, 2, workingWeekdays),
    investigationDueOn: addCalendarDays(anchorDate, 15),
  };
}

export function validateWorkEventShape(input: WorkEventShape): FieldIssue[] {
  const issues: FieldIssue[] = [];
  const isDisease = input.type === WorkEventType.OCCUPATIONAL_DISEASE;
  const isAccident = input.type === WorkEventType.WORK_ACCIDENT;

  if (isDisease && !input.diagnosisReceivedOn) {
    issues.push({
      field: 'diagnosis_received_on',
      message: 'Indica cuándo se recibió el diagnóstico laboral.',
    });
  }
  if (!isDisease && input.diagnosisReceivedOn) {
    issues.push({
      field: 'diagnosis_received_on',
      message: 'La fecha de diagnóstico solo corresponde a enfermedad laboral.',
    });
  }
  if (!isDisease && !input.occurredOn) {
    issues.push({
      field: 'occurred_on',
      message: 'Indica la fecha de ocurrencia del evento.',
    });
  }
  if (isDisease && input.occurredOn) {
    issues.push({
      field: 'occurred_on',
      message:
        'La enfermedad usa la recepción del diagnóstico como fecha ancla.',
    });
  }
  if (isAccident && !input.accidentSeverity) {
    issues.push({
      field: 'accident_severity',
      message: 'Clasifica el accidente como no grave, grave o mortal.',
    });
  }
  if (!isAccident && input.accidentSeverity) {
    issues.push({
      field: 'accident_severity',
      message: 'La severidad solo corresponde a accidentes de trabajo.',
    });
  }
  return issues;
}

function recipientsFor(
  type: WorkEventType,
  severity: AccidentSeverity | null,
): ReportRecipient[] {
  if (type === WorkEventType.INCIDENT) return [];
  if (type === WorkEventType.OCCUPATIONAL_DISEASE) {
    return [
      ReportRecipient.ARL,
      ReportRecipient.EPS,
      ReportRecipient.TERRITORIAL_OFFICE,
    ];
  }

  const recipients = [ReportRecipient.ARL, ReportRecipient.EPS];
  if (
    severity === AccidentSeverity.SERIOUS ||
    severity === AccidentSeverity.FATAL
  ) {
    recipients.push(ReportRecipient.TERRITORIAL_OFFICE);
  }
  return recipients;
}
