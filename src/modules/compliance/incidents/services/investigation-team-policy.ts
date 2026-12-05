import {
  AccidentSeverity,
  InvestigationParticipantRole,
  WorkEventType,
} from '../types/work-event.types';

export interface InvestigationTeamParticipantShape {
  role: InvestigationParticipantRole;
  licenseNumber: string | null;
}

export interface InvestigationTeamIssue {
  field: 'role' | 'license_number';
  role: InvestigationParticipantRole;
  message: string;
}

export interface InvestigationTeamEvaluation {
  readyForClosure: boolean;
  issues: InvestigationTeamIssue[];
}

const BASE_ROLES = [
  InvestigationParticipantRole.AREA_RESPONSIBLE,
  InvestigationParticipantRole.COPASST_OR_VIGIA,
  InvestigationParticipantRole.SST_RESPONSIBLE,
] as const;

export function evaluateInvestigationTeam(
  eventType: WorkEventType,
  accidentSeverity: AccidentSeverity | null,
  participants: InvestigationTeamParticipantShape[],
): InvestigationTeamEvaluation {
  const requiredRoles: InvestigationParticipantRole[] = [...BASE_ROLES];
  if (
    eventType === WorkEventType.WORK_ACCIDENT &&
    (accidentSeverity === AccidentSeverity.SERIOUS ||
      accidentSeverity === AccidentSeverity.FATAL)
  ) {
    requiredRoles.push(InvestigationParticipantRole.LICENSED_SST_PROFESSIONAL);
  }

  const issues: InvestigationTeamIssue[] = [];
  for (const role of requiredRoles) {
    const participant = participants.find((item) => item.role === role);
    if (!participant) {
      issues.push({
        field: 'role',
        role,
        message: `Falta ${roleLabel(role)} en el equipo investigador.`,
      });
      continue;
    }
    if (
      role === InvestigationParticipantRole.LICENSED_SST_PROFESSIONAL &&
      !participant.licenseNumber?.trim()
    ) {
      issues.push({
        field: 'license_number',
        role,
        message: 'Registra la licencia SST de la persona profesional.',
      });
    }
  }

  return { readyForClosure: issues.length === 0, issues };
}

function roleLabel(role: InvestigationParticipantRole): string {
  return {
    [InvestigationParticipantRole.AREA_RESPONSIBLE]:
      'la jefatura inmediata o responsable del área',
    [InvestigationParticipantRole.COPASST_OR_VIGIA]:
      'la representación del COPASST o Vigía SST',
    [InvestigationParticipantRole.SST_RESPONSIBLE]:
      'la persona responsable del SG-SST',
    [InvestigationParticipantRole.LICENSED_SST_PROFESSIONAL]:
      'una persona profesional con licencia SST',
    [InvestigationParticipantRole.OTHER]: 'un participante adicional',
  }[role];
}
