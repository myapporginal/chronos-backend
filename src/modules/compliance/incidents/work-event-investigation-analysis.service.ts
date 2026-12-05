import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ConflictException } from '@common/exceptions/conflict.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { UpsertInvestigationAnalysisDto } from './dtos/investigation-analysis.dto';
import { InvestigationAction } from './entities/investigation-action.entity';
import { InvestigationCause } from './entities/investigation-cause.entity';
import { WorkEventInvestigation } from './entities/work-event-investigation.entity';
import { WorkEvent } from './entities/work-event.entity';
import { evaluateInvestigationAnalysis } from './services/investigation-analysis-policy';
import { InvestigationActionStatus } from './types/work-event.types';
import { InvestigationStatus } from './types/work-event.types';

@Injectable()
export class WorkEventInvestigationAnalysisService {
  constructor(
    @InjectRepository(WorkEvent)
    private readonly eventRepository: Repository<WorkEvent>,
    private readonly dataSource: DataSource,
  ) {}

  async saveAnalysis(
    companyId: string,
    actorId: string,
    eventId: string,
    dto: UpsertInvestigationAnalysisDto,
  ) {
    const event = await this.eventRepository.findOne({
      where: { id: eventId, companyId },
    });
    if (!event) throw new NotFoundException();
    this.validateCauseLinks(dto);

    const saved = await this.dataSource.transaction(async (manager) => {
      const investigations = manager.getRepository(WorkEventInvestigation);
      const causeRepository = manager.getRepository(InvestigationCause);
      const actionRepository = manager.getRepository(InvestigationAction);
      const investigation = await investigations.findOne({
        where: { eventId, companyId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!investigation) throw new NotFoundException();
      if (investigation.status !== InvestigationStatus.DRAFT) {
        throw new ConflictException(
          'El análisis solo puede modificarse mientras la investigación está en borrador.',
        );
      }
      const nextVersion = investigation.analysisVersion + 1;
      await actionRepository.softDelete({ investigationId: investigation.id });
      await causeRepository.softDelete({ investigationId: investigation.id });

      investigation.analysisVersion = nextVersion;
      investigation.factualNarrative = dto.factualNarrative?.trim() || null;
      investigation.analysisMethod = dto.analysisMethod?.trim() || null;
      investigation.conclusions = dto.conclusions?.trim() || null;
      investigation.updatedBy = actorId;
      await investigations.save(investigation);

      const causeEntries = dto.causes.map((cause) => ({
        clientKey: cause.clientKey,
        entity: causeRepository.create({
          id: randomUUID(),
          investigationId: investigation.id,
          analysisVersion: nextVersion,
          level: cause.level,
          nature: cause.nature,
          description: cause.description.trim(),
          evidenceNote: cause.evidenceNote?.trim() || null,
          createdBy: actorId,
        }),
      }));
      const causes = await causeRepository.save(
        causeEntries.map((entry) => entry.entity),
      );
      const causeByClientKey = new Map(
        causeEntries.map((entry) => [entry.clientKey, entry.entity]),
      );
      const actions = await actionRepository.save(
        dto.actions.map((action) =>
          actionRepository.create({
            id: randomUUID(),
            investigationId: investigation.id,
            analysisVersion: nextVersion,
            description: action.description.trim(),
            interventionLevel: action.interventionLevel,
            responsibleName: action.responsibleName.trim(),
            dueOn: action.dueOn,
            status: InvestigationActionStatus.PENDING,
            completedOn: null,
            effectiveness: null,
            lastFollowedOn: null,
            controlMeasureId: null,
            annualPlanActivityId: null,
            createdBy: actorId,
            updatedBy: actorId,
            causes: action.causeKeys.map((key) => causeByClientKey.get(key)!),
          }),
        ),
      );
      return { investigation, causes, actions };
    });

    return this.toView(saved.investigation, saved.causes, saved.actions);
  }

  private validateCauseLinks(dto: UpsertInvestigationAnalysisDto): void {
    const causeKeys = new Set(dto.causes.map((cause) => cause.clientKey));
    if (causeKeys.size !== dto.causes.length) {
      throw new ValidationException([
        {
          field: 'causes',
          message: 'Cada causa debe tener una referencia única.',
        },
      ]);
    }
    if (
      dto.actions.some((action) =>
        action.causeKeys.some((key) => !causeKeys.has(key)),
      )
    ) {
      throw new ValidationException([
        {
          field: 'actions',
          message:
            'Una medida está relacionada con una causa que no existe en el borrador.',
        },
      ]);
    }
  }

  private toView(
    investigation: WorkEventInvestigation,
    causes: InvestigationCause[],
    actions: InvestigationAction[],
  ) {
    const evaluation = evaluateInvestigationAnalysis({
      factualNarrative: investigation.factualNarrative,
      conclusions: investigation.conclusions,
      causes,
      actions: actions.map((action) => ({
        causeIds: action.causes.map((cause) => cause.id),
      })),
    });
    return {
      analysis_version: investigation.analysisVersion,
      factual_narrative: investigation.factualNarrative,
      analysis_method: investigation.analysisMethod,
      conclusions: investigation.conclusions,
      analysis_ready_for_review: evaluation.readyForReview,
      analysis_issues: evaluation.issues,
      causes: causes.map((cause) => ({
        id: cause.id,
        analysis_version: cause.analysisVersion,
        level: cause.level,
        nature: cause.nature,
        description: cause.description,
        evidence_note: cause.evidenceNote,
      })),
      actions: actions.map((action) => ({
        id: action.id,
        analysis_version: action.analysisVersion,
        description: action.description,
        intervention_level: action.interventionLevel,
        responsible_name: action.responsibleName,
        due_on: action.dueOn,
        status: action.status,
        completed_on: action.completedOn,
        cause_ids: action.causes.map((cause) => cause.id),
      })),
    };
  }
}
