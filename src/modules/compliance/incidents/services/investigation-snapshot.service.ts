import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { InvestigationAction } from '../entities/investigation-action.entity';
import { InvestigationCause } from '../entities/investigation-cause.entity';
import { InvestigationSnapshot } from '../entities/investigation-review.entity';
import { InvestigationTeamParticipant } from '../entities/investigation-team-participant.entity';
import { WorkEventInvestigation } from '../entities/work-event-investigation.entity';
import { WorkEvent } from '../entities/work-event.entity';

@Injectable()
export class InvestigationSnapshotService {
  build(
    event: WorkEvent,
    investigation: WorkEventInvestigation,
    participants: InvestigationTeamParticipant[],
    causes: InvestigationCause[],
    actions: InvestigationAction[],
  ): InvestigationSnapshot {
    return {
      schema_version: 'investigation-closure-v1',
      investigation: {
        id: investigation.id,
        revision: investigation.revision,
        team_version: investigation.teamVersion,
        analysis_version: investigation.analysisVersion,
      },
      event: {
        id: event.id,
        type: event.type,
        accident_severity: event.accidentSeverity,
        employee_id: event.employeeId,
        work_center_id: event.workCenterId,
        work_area_id: event.workAreaId,
        hazard_id: event.hazardId,
        occurred_on: event.occurredOn,
        occurred_time: event.occurredTime,
        diagnosis_received_on: event.diagnosisReceivedOn,
        factual_summary: event.factualSummary,
        mechanism: event.mechanism,
        investigation_due_on: event.investigationDueOn,
      },
      participants: participants.map((participant) => ({
        id: participant.id,
        role: participant.role,
        source: participant.source,
        employee_id: participant.employeeId,
        full_name: participant.fullName,
        role_title: participant.roleTitle,
        organization: participant.organization,
        license_number: participant.licenseNumber,
        license_issued_by: participant.licenseIssuedBy,
      })),
      analysis: {
        factual_narrative: investigation.factualNarrative,
        analysis_method: investigation.analysisMethod,
        conclusions: investigation.conclusions,
        causes: causes.map((cause) => ({
          id: cause.id,
          level: cause.level,
          nature: cause.nature,
          description: cause.description,
          evidence_note: cause.evidenceNote,
        })),
        actions: actions.map((action) => ({
          id: action.id,
          description: action.description,
          intervention_level: action.interventionLevel,
          responsible_name: action.responsibleName,
          due_on: action.dueOn,
          cause_ids: action.causes.map((cause) => cause.id),
        })),
      },
    };
  }

  hash(snapshot: InvestigationSnapshot): string {
    return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
  }
}
