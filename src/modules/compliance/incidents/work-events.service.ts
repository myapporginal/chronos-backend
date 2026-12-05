import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { SharedStandardContextService } from '@modules/compliance/cycles/services/shared-standard-context.service';
import { EvidenceService } from '@modules/evidence/evidence.service';
import {
  EvidenceFile,
  EvidenceSensitivity,
  EvidenceTargetType,
} from '@modules/evidence/types/evidence.types';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { WorkArea } from '@modules/organization-structure/work-areas/work-area.entity';
import { WorkCenter } from '@modules/organization-structure/work-centers/work-center.entity';
import { Hazard } from '@modules/risk-management/hazards/hazard.entity';
import { RiskAssessment } from '@modules/risk-management/risk-assessment/risk-assessment.entity';
import { ControlMeasure } from '@modules/risk-management/control-measures/control-measure.entity';
import { AnnualPlanActivity } from '../annual-plan/entities/annual-plan-activity.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import {
  DataSource,
  IsNull,
  LessThanOrEqual,
  MoreThanOrEqual,
  Repository,
} from 'typeorm';
import {
  CreateWorkEventDto,
  SubmitWorkEventReportDto,
  UpsertOperatingScheduleDto,
  UploadWorkEventReportEvidenceDto,
} from './dtos/work-event.dto';
import { LegalCalendarVersion } from './entities/legal-calendar-version.entity';
import { OperatingSchedule } from './entities/operating-schedule.entity';
import { WorkEventReport } from './entities/work-event-report.entity';
import { WorkEventInvestigation } from './entities/work-event-investigation.entity';
import { WorkEvent } from './entities/work-event.entity';
import {
  InvestigationAcceptanceKind,
  InvestigationActionStatus,
  InvestigationReviewStatus,
  InvestigationStatus,
  WorkEventType,
} from './types/work-event.types';
import { evaluateInvestigationTeam } from './services/investigation-team-policy';
import { evaluateInvestigationAnalysis } from './services/investigation-analysis-policy';
import { resolveOperatingSchedule } from './services/operating-schedule-policy';
import {
  buildWorkEventObligations,
  validateWorkEventShape,
} from './services/work-event-obligation-policy';

@Injectable()
export class WorkEventsService {
  constructor(
    @InjectRepository(WorkEvent)
    private readonly eventRepository: Repository<WorkEvent>,
    @InjectRepository(WorkEventReport)
    private readonly reportRepository: Repository<WorkEventReport>,
    @InjectRepository(OperatingSchedule)
    private readonly scheduleRepository: Repository<OperatingSchedule>,
    @InjectRepository(LegalCalendarVersion)
    private readonly calendarRepository: Repository<LegalCalendarVersion>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(WorkCenter)
    private readonly workCenterRepository: Repository<WorkCenter>,
    @InjectRepository(WorkArea)
    private readonly workAreaRepository: Repository<WorkArea>,
    @InjectRepository(Hazard)
    private readonly hazardRepository: Repository<Hazard>,
    private readonly standardContext: SharedStandardContextService,
    private readonly evidenceService: EvidenceService,
    private readonly dataSource: DataSource,
    @InjectRepository(RiskAssessment)
    private readonly riskRepository: Repository<RiskAssessment>,
    @InjectRepository(ControlMeasure)
    private readonly controlRepository: Repository<ControlMeasure>,
    @InjectRepository(AnnualPlanActivity)
    private readonly activityRepository: Repository<AnnualPlanActivity>,
  ) {}

  async getOverview(companyId: string) {
    const [
      events,
      schedules,
      calendar,
      employees,
      workCenters,
      workAreas,
      hazards,
      risks,
      controls,
      annualActivities,
    ] = await Promise.all([
      this.eventRepository.find({
        where: { companyId },
        relations: {
          employee: true,
          workCenter: true,
          workArea: true,
          hazard: true,
          reports: true,
          investigation: {
            participants: true,
            causes: true,
            actions: {
              causes: true,
              followUps: { creator: true },
              controlMeasure: { riskAssessment: { hazard: true } },
              annualPlanActivity: { plan: true },
            },
            reviews: { acceptances: true },
          },
        },
        order: { createdAt: 'DESC' },
      }),
      this.scheduleRepository.find({ where: { companyId } }),
      this.calendarRepository.findOne({
        where: { countryCode: 'CO' },
        order: { effectiveFrom: 'DESC' },
      }),
      this.employeeRepository.find({
        where: { workCenter: { companyId }, isActive: true },
        relations: { workCenter: true },
        order: { firstName: 'ASC', lastName: 'ASC' },
      }),
      this.workCenterRepository.find({
        where: { companyId, isActive: true },
        order: { name: 'ASC' },
      }),
      this.workAreaRepository.find({
        where: { workCenter: { companyId } },
        relations: { workCenter: true },
        order: { name: 'ASC' },
      }),
      this.hazardRepository.find({
        where: [{ companyId }, { companyId: IsNull() }],
        order: { name: 'ASC' },
      }),
      this.riskRepository.find({
        where: { companyId },
        relations: { hazard: true, workCenter: true },
        order: { processName: 'ASC' },
      }),
      this.controlRepository.find({
        where: { companyId },
        relations: { riskAssessment: { hazard: true } },
        order: { dueDate: 'ASC' },
      }),
      this.activityRepository.find({
        where: { companyId },
        relations: { plan: true },
        order: { dueDate: 'ASC' },
      }),
    ]);
    const reportIds = events.flatMap((event) =>
      event.reports.map((report) => report.id),
    );
    const evidence = await this.evidenceService.listDomainEvidence(
      companyId,
      EvidenceTargetType.WORK_EVENT_REPORT,
      reportIds,
    );
    const evidenceByReport = evidence.reduce((grouped, item) => {
      const items = grouped.get(item.targetId) ?? [];
      items.push(item);
      grouped.set(item.targetId, items);
      return grouped;
    }, new Map<string, typeof evidence>());
    const actionIds = events.flatMap(
      (event) => event.investigation?.actions.map((action) => action.id) ?? [],
    );
    const actionEvidence = await this.evidenceService.listDomainEvidence(
      companyId,
      EvidenceTargetType.INVESTIGATION_ACTION,
      actionIds,
    );
    const evidenceByAction = actionEvidence.reduce((grouped, item) => {
      const items = grouped.get(item.targetId) ?? [];
      items.push(item);
      grouped.set(item.targetId, items);
      return grouped;
    }, new Map<string, typeof actionEvidence>());

    return {
      legal_calendar: calendar
        ? {
            id: calendar.id,
            code: calendar.code,
            timezone: calendar.timezone,
            working_weekdays: calendar.workingWeekdays,
            source_title: calendar.sourceTitle,
            source_url: calendar.sourceUrl,
          }
        : null,
      schedules: schedules.map((schedule) => this.toScheduleView(schedule)),
      options: {
        employees: employees.map((employee) => ({
          id: employee.id,
          name: `${employee.firstName} ${employee.lastName}`,
          work_center_id: employee.workCenterId,
        })),
        work_centers: workCenters.map((center) => ({
          id: center.id,
          name: center.name,
        })),
        work_areas: workAreas.map((area) => ({
          id: area.id,
          name: area.name,
          work_center_id: area.workCenterId,
        })),
        hazards: hazards.map((hazard) => ({
          id: hazard.id,
          name: hazard.name,
        })),
        risk_assessments: risks.map((risk) => ({
          id: risk.id,
          hazard_name: risk.hazard.name,
          process_name: risk.processName,
          work_center_name: risk.workCenter.name,
        })),
        control_measures: controls.map((control) => ({
          id: control.id,
          risk_assessment_id: control.riskAssessmentId,
          description: control.description,
          hazard_name: control.riskAssessment.hazard.name,
          source: control.source,
        })),
        annual_plan_activities: annualActivities.map((activity) => ({
          id: activity.id,
          year: activity.plan.year,
          title: activity.title,
          source: activity.source,
        })),
      },
      events: events.map((event) =>
        this.toDetailedView(event, evidenceByReport, evidenceByAction),
      ),
    };
  }

  async createEvent(
    companyId: string,
    actorId: string,
    dto: CreateWorkEventDto,
  ) {
    const issues = validateWorkEventShape(dto);
    this.validateDiagnosisMetadata(dto, issues);
    if (issues.length > 0) throw new ValidationException(issues);

    const anchorDate = dto.diagnosisReceivedOn ?? dto.occurredOn!;
    const applicableArticle =
      await this.standardContext.resolveApplicableArticle(
        companyId,
        anchorDate,
      );
    if (applicableArticle !== 9) {
      throw new ValidationException([
        {
          field: 'type',
          message:
            'Este registro solo está disponible para empresas sujetas al Artículo 9.',
        },
      ]);
    }

    const [employee, workCenter, schedules, calendar] = await Promise.all([
      this.employeeRepository.findOne({
        where: { id: dto.employeeId, workCenter: { companyId } },
        relations: { workCenter: true },
      }),
      this.workCenterRepository.findOne({
        where: { id: dto.workCenterId, companyId },
      }),
      this.scheduleRepository.find({ where: { companyId } }),
      this.calendarRepository.findOne({
        where: [
          {
            countryCode: 'CO',
            effectiveFrom: LessThanOrEqual(anchorDate),
            effectiveTo: IsNull(),
          },
          {
            countryCode: 'CO',
            effectiveFrom: LessThanOrEqual(anchorDate),
            effectiveTo: MoreThanOrEqual(anchorDate),
          },
        ],
        order: { effectiveFrom: 'DESC' },
      }),
    ]);
    if (!employee || !workCenter || !calendar) throw new NotFoundException();
    await this.validateOptionalReferences(companyId, dto);

    const obligations = buildWorkEventObligations(
      dto,
      calendar.workingWeekdays,
    );
    const schedule = resolveOperatingSchedule(schedules, dto.workCenterId);
    const scheduleSnapshot = schedule
      ? {
          schedule_id: schedule.id,
          work_center_id: schedule.workCenterId,
          timezone: schedule.timezone,
          working_weekdays: schedule.workingWeekdays,
          starts_at: schedule.startsAt,
          ends_at: schedule.endsAt,
          inherited: schedule.inherited,
        }
      : null;

    const event = await this.dataSource.transaction(async (manager) => {
      const events = manager.getRepository(WorkEvent);
      const reports = manager.getRepository(WorkEventReport);
      const investigations = manager.getRepository(WorkEventInvestigation);
      const created = await events.save(
        events.create({
          id: randomUUID(),
          companyId,
          employeeId: dto.employeeId,
          workCenterId: dto.workCenterId,
          workAreaId: dto.workAreaId ?? null,
          hazardId: dto.hazardId ?? null,
          type: dto.type,
          accidentSeverity: dto.accidentSeverity ?? null,
          occurredOn: dto.occurredOn ?? null,
          occurredTime: dto.occurredTime ?? null,
          diagnosisReceivedOn: dto.diagnosisReceivedOn ?? null,
          diagnosisIssuer: dto.diagnosisIssuer?.trim() || null,
          diagnosisReference: dto.diagnosisReference?.trim() || null,
          factualSummary: dto.factualSummary.trim(),
          mechanism: dto.mechanism?.trim() || null,
          legalCalendarVersionId: calendar.id,
          reportDueOn: obligations.reportDueOn,
          investigationDueOn: obligations.investigationDueOn,
          operatingScheduleSnapshot: scheduleSnapshot,
          createdBy: actorId,
          updatedBy: actorId,
        }),
      );
      await investigations.save(
        investigations.create({
          id: randomUUID(),
          companyId,
          eventId: created.id,
          status: InvestigationStatus.DRAFT,
          teamVersion: 0,
          analysisVersion: 0,
          revision: 1,
          factualNarrative: null,
          analysisMethod: null,
          conclusions: null,
          createdBy: actorId,
          updatedBy: actorId,
          closedAt: null,
          closedBy: null,
        }),
      );
      if (obligations.reportRecipients.length > 0) {
        await reports.save(
          obligations.reportRecipients.map((recipient) =>
            reports.create({
              id: randomUUID(),
              companyId,
              eventId: created.id,
              recipient,
              submittedOn: null,
              filingNumber: null,
              channel: null,
              submittedBy: null,
            }),
          ),
        );
      }
      return created;
    });

    return this.toView(event, scheduleSnapshot);
  }

  async submitReport(
    companyId: string,
    actorId: string,
    reportId: string,
    dto: SubmitWorkEventReportDto,
  ) {
    const report = await this.reportRepository.findOne({
      where: { id: reportId, companyId },
      relations: { event: true },
    });
    if (!report) throw new NotFoundException();
    report.submittedOn = dto.submittedOn;
    report.filingNumber = dto.filingNumber.trim();
    report.channel = dto.channel.trim();
    report.submittedBy = actorId;
    await this.reportRepository.save(report);
    return this.toReportView(report);
  }

  async uploadReportEvidence(
    companyId: string,
    actorId: string,
    reportId: string,
    dto: UploadWorkEventReportEvidenceDto,
    file: EvidenceFile,
  ) {
    const report = await this.reportRepository.findOne({
      where: { id: reportId, companyId },
      relations: { event: true },
    });
    if (!report) throw new NotFoundException();
    const anchorDate =
      report.event.diagnosisReceivedOn ?? report.event.occurredOn!;
    return this.evidenceService.saveDomainEvidence({
      companyId,
      actorId,
      validityYear: Number(anchorDate.slice(0, 4)),
      classification: dto.evidenceType,
      sensitivity: EvidenceSensitivity.MEDICAL,
      target: { type: EvidenceTargetType.WORK_EVENT_REPORT, id: report.id },
      standardCodes: ['ART9-14'],
      documentMetadata: { recipient: report.recipient },
      file,
    });
  }

  async downloadEvidence(
    companyId: string,
    actorId: string,
    evidenceId: string,
  ) {
    return this.evidenceService.downloadDomainVersion(
      companyId,
      actorId,
      evidenceId,
      EvidenceTargetType.WORK_EVENT_REPORT,
    );
  }

  async upsertOperatingSchedule(
    companyId: string,
    actorId: string,
    workCenterId: string | null,
    dto: UpsertOperatingScheduleDto,
  ) {
    if (dto.timezone !== 'America/Bogota' || dto.startsAt >= dto.endsAt) {
      throw new ValidationException([
        {
          field: dto.timezone !== 'America/Bogota' ? 'timezone' : 'ends_at',
          message:
            dto.timezone !== 'America/Bogota'
              ? 'La zona horaria debe ser America/Bogota.'
              : 'La hora final debe ser posterior a la hora inicial.',
        },
      ]);
    }
    if (workCenterId) {
      const center = await this.workCenterRepository.findOne({
        where: { id: workCenterId, companyId },
      });
      if (!center) throw new NotFoundException();
    }
    let schedule = await this.scheduleRepository.findOne({
      where: {
        companyId,
        workCenterId: workCenterId ?? IsNull(),
      },
    });
    schedule ??= this.scheduleRepository.create({
      id: randomUUID(),
      companyId,
      workCenterId,
      createdBy: actorId,
    });
    Object.assign(schedule, {
      timezone: dto.timezone,
      workingWeekdays: [...dto.workingWeekdays].sort(),
      startsAt: dto.startsAt,
      endsAt: dto.endsAt,
      updatedBy: actorId,
    });
    return this.toScheduleView(await this.scheduleRepository.save(schedule));
  }

  async deleteOperatingSchedule(
    companyId: string,
    workCenterId: string | null,
  ): Promise<void> {
    const schedule = await this.scheduleRepository.findOne({
      where: {
        companyId,
        workCenterId: workCenterId ?? IsNull(),
      },
    });
    if (!schedule) throw new NotFoundException();
    await this.scheduleRepository.remove(schedule);
  }

  private async validateOptionalReferences(
    companyId: string,
    dto: CreateWorkEventDto,
  ): Promise<void> {
    if (dto.workAreaId) {
      const area = await this.workAreaRepository.findOne({
        where: { id: dto.workAreaId, workCenterId: dto.workCenterId },
      });
      if (!area) throw new NotFoundException();
    }
    if (dto.hazardId) {
      const hazard = await this.hazardRepository.findOne({
        where: [
          { id: dto.hazardId, companyId },
          { id: dto.hazardId, companyId: IsNull() },
        ],
      });
      if (!hazard) throw new NotFoundException();
    }
  }

  private validateDiagnosisMetadata(
    dto: CreateWorkEventDto,
    issues: { field: string; message: string }[],
  ): void {
    const isDisease = dto.type === WorkEventType.OCCUPATIONAL_DISEASE;
    if (isDisease && !dto.diagnosisIssuer?.trim()) {
      issues.push({
        field: 'diagnosis_issuer',
        message: 'Indica la entidad que emitió el diagnóstico.',
      });
    }
    if (isDisease && !dto.diagnosisReference?.trim()) {
      issues.push({
        field: 'diagnosis_reference',
        message: 'Indica la referencia del diagnóstico.',
      });
    }
    if (!isDisease && (dto.diagnosisIssuer || dto.diagnosisReference)) {
      issues.push({
        field: 'diagnosis_reference',
        message:
          'La referencia del diagnóstico solo corresponde a enfermedad laboral.',
      });
    }
  }

  private toView(event: WorkEvent, schedule: Record<string, unknown> | null) {
    return {
      id: event.id,
      type: event.type,
      employee_id: event.employeeId,
      work_center_id: event.workCenterId,
      report_due_on: event.reportDueOn,
      investigation_due_on: event.investigationDueOn,
      legal_calendar_version_id: event.legalCalendarVersionId,
      operating_schedule: schedule,
    };
  }

  private toReportView(report: WorkEventReport) {
    return {
      id: report.id,
      event_id: report.eventId,
      recipient: report.recipient,
      submitted_on: report.submittedOn,
      filing_number: report.filingNumber,
      channel: report.channel,
    };
  }

  private toDetailedView(
    event: WorkEvent,
    evidenceByReport: Map<
      string,
      Awaited<ReturnType<EvidenceService['listDomainEvidence']>>
    >,
    evidenceByAction: Map<
      string,
      Awaited<ReturnType<EvidenceService['listDomainEvidence']>>
    >,
  ) {
    const investigation = event.investigation;
    const teamEvaluation = investigation
      ? evaluateInvestigationTeam(
          event.type,
          event.accidentSeverity,
          investigation.participants,
        )
      : null;
    const analysisEvaluation = investigation
      ? evaluateInvestigationAnalysis({
          factualNarrative: investigation.factualNarrative,
          conclusions: investigation.conclusions,
          causes: investigation.causes,
          actions: investigation.actions.map((action) => ({
            causeIds: action.causes.map((cause) => cause.id),
          })),
        })
      : null;
    const latestReview = investigation?.reviews
      .slice()
      .sort((left, right) => right.sequence - left.sequence)[0];
    return {
      id: event.id,
      type: event.type,
      accident_severity: event.accidentSeverity,
      employee: {
        id: event.employeeId,
        name: `${event.employee.firstName} ${event.employee.lastName}`,
      },
      work_center: { id: event.workCenterId, name: event.workCenter.name },
      work_area: event.workArea
        ? { id: event.workAreaId, name: event.workArea.name }
        : null,
      hazard: event.hazard
        ? { id: event.hazardId, name: event.hazard.name }
        : null,
      occurred_on: event.occurredOn,
      occurred_time: event.occurredTime?.slice(0, 5) ?? null,
      diagnosis_received_on: event.diagnosisReceivedOn,
      diagnosis_issuer: event.diagnosisIssuer,
      diagnosis_reference: event.diagnosisReference,
      factual_summary: event.factualSummary,
      mechanism: event.mechanism,
      report_due_on: event.reportDueOn,
      investigation_due_on: event.investigationDueOn,
      operating_schedule: event.operatingScheduleSnapshot,
      reports: event.reports.map((report) => ({
        ...this.toReportView(report),
        evidence: (evidenceByReport.get(report.id) ?? []).map((item) => ({
          id: item.id,
          document_id: item.documentId,
          evidence_type: item.classification,
          original_name: item.originalName,
          version: item.version,
          is_current: item.isCurrent,
          uploaded_at: item.uploadedAt,
        })),
      })),
      investigation: investigation
        ? {
            id: investigation.id,
            status: investigation.status,
            revision: investigation.revision,
            team_version: investigation.teamVersion,
            team_ready_for_closure: teamEvaluation!.readyForClosure,
            team_issues: teamEvaluation!.issues,
            analysis_version: investigation.analysisVersion,
            factual_narrative: investigation.factualNarrative,
            analysis_method: investigation.analysisMethod,
            conclusions: investigation.conclusions,
            analysis_ready_for_review: analysisEvaluation!.readyForReview,
            analysis_issues: analysisEvaluation!.issues,
            participants: investigation.participants.map((participant) => ({
              id: participant.id,
              team_version: participant.teamVersion,
              role: participant.role,
              source: participant.source,
              employee_id: participant.employeeId,
              full_name: participant.fullName,
              role_title: participant.roleTitle,
              organization: participant.organization,
              license_number: participant.licenseNumber,
              license_issued_by: participant.licenseIssuedBy,
            })),
            causes: investigation.causes.map((cause) => ({
              id: cause.id,
              analysis_version: cause.analysisVersion,
              level: cause.level,
              nature: cause.nature,
              description: cause.description,
              evidence_note: cause.evidenceNote,
            })),
            actions: investigation.actions.map((action) => ({
              id: action.id,
              analysis_version: action.analysisVersion,
              description: action.description,
              intervention_level: action.interventionLevel,
              responsible_name: action.responsibleName,
              due_on: action.dueOn,
              status: action.status,
              completed_on: action.completedOn,
              effectiveness: action.effectiveness,
              last_followed_on: action.lastFollowedOn,
              is_overdue:
                action.status !== InvestigationActionStatus.COMPLETED &&
                action.dueOn < new Date().toISOString().slice(0, 10),
              planning_status: action.annualPlanActivityId
                ? 'scheduled'
                : 'pending',
              control_measure: action.controlMeasure
                ? {
                    id: action.controlMeasure.id,
                    description: action.controlMeasure.description,
                    hazard_name:
                      action.controlMeasure.riskAssessment.hazard.name,
                  }
                : null,
              annual_plan_activity: action.annualPlanActivity
                ? {
                    id: action.annualPlanActivity.id,
                    year: action.annualPlanActivity.plan.year,
                    title: action.annualPlanActivity.title,
                  }
                : null,
              follow_ups: action.followUps
                .slice()
                .sort((left, right) =>
                  right.followedOn.localeCompare(left.followedOn),
                )
                .map((followUp) => ({
                  id: followUp.id,
                  previous_status: followUp.previousStatus,
                  status: followUp.status,
                  followed_on: followUp.followedOn,
                  note: followUp.note,
                  effectiveness: followUp.effectiveness,
                  created_by_name:
                    `${followUp.creator.firstName} ${followUp.creator.lastName}`.trim() ||
                    followUp.creator.email,
                  created_at: followUp.createdAt,
                })),
              evidence: (evidenceByAction.get(action.id) ?? []).map((item) => ({
                id: item.id,
                original_name: item.originalName,
                mime_type: item.mimeType,
                size_bytes: item.sizeBytes,
                version: item.version,
                uploaded_at: item.uploadedAt,
              })),
              cause_ids: action.causes.map((cause) => cause.id),
            })),
            latest_review: latestReview
              ? {
                  id: latestReview.id,
                  sequence: latestReview.sequence,
                  status: latestReview.status,
                  snapshot_hash: latestReview.snapshotHash,
                  team_version: latestReview.teamVersion,
                  analysis_version: latestReview.analysisVersion,
                  submitted_at: latestReview.submittedAt,
                  reviewed_at: latestReview.reviewedAt,
                  review_notes: latestReview.reviewNotes,
                  closed_at: latestReview.closedAt,
                  close_ready:
                    latestReview.status ===
                      InvestigationReviewStatus.APPROVED &&
                    latestReview.acceptances
                      .filter(
                        (acceptance) =>
                          acceptance.kind ===
                          InvestigationAcceptanceKind.INVESTIGATOR,
                      )
                      .every((acceptance) => Boolean(acceptance.acceptedAt)) &&
                    latestReview.acceptances.some(
                      (acceptance) =>
                        acceptance.kind !==
                          InvestigationAcceptanceKind.INVESTIGATOR &&
                        Boolean(acceptance.acceptedAt),
                    ),
                  acceptances: latestReview.acceptances.map((acceptance) => ({
                    id: acceptance.id,
                    kind: acceptance.kind,
                    participant_id: acceptance.participantId,
                    full_name: acceptance.fullName,
                    role_title: acceptance.roleTitle,
                    delegation_reference: acceptance.delegationReference,
                    accepted_at: acceptance.acceptedAt,
                    link_expires_at: acceptance.tokenUsedAt
                      ? null
                      : acceptance.tokenExpiresAt,
                  })),
                }
              : null,
          }
        : null,
      created_at: event.createdAt,
    };
  }

  private toScheduleView(schedule: OperatingSchedule) {
    return {
      id: schedule.id,
      work_center_id: schedule.workCenterId,
      timezone: schedule.timezone,
      working_weekdays: schedule.workingWeekdays,
      starts_at: schedule.startsAt,
      ends_at: schedule.endsAt,
    };
  }
}
