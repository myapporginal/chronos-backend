import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ConflictException } from '@common/exceptions/conflict.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { User } from '@modules/access-control/users/user.entity';
import { SharedComplianceDomain } from '@modules/compliance/cycles/services/shared-standard-context';
import { SharedStandardContextService } from '@modules/compliance/cycles/services/shared-standard-context.service';
import { EvidenceService } from '@modules/evidence/evidence.service';
import {
  EvidenceSensitivity,
  EvidenceTargetType,
  EvidenceVersionView,
} from '@modules/evidence/types/evidence.types';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { ControlMeasureSource, ControlStatus } from '../common/utils/enums';
import { RiskAssessment } from '../risk-assessment/risk-assessment.entity';
import {
  CompleteControlMeasureDto,
  UpsertControlMeasureDto,
} from './dtos/control-measure.dto';
import { ControlMeasure } from './control-measure.entity';
import {
  evaluateControlMeasure,
  requiresPriorityMeasure,
  summarizeRiskCoverage,
} from './services/control-measure-policy';

export interface UploadedControlMeasureFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

@Injectable()
export class ControlMeasureService {
  constructor(
    @InjectRepository(ControlMeasure)
    private readonly measureRepository: Repository<ControlMeasure>,
    @InjectRepository(RiskAssessment)
    private readonly riskRepository: Repository<RiskAssessment>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    private readonly dataSource: DataSource,
    private readonly evidenceService: EvidenceService,
    private readonly standardContext: SharedStandardContextService,
  ) {}

  async getOverview(companyId: string) {
    const [risks, measures, workers, context] = await Promise.all([
      this.riskRepository.find({
        where: { companyId },
        relations: { hazard: true, workCenter: true },
        order: { nr: 'DESC' },
      }),
      this.measureRepository.find({
        where: { companyId },
        relations: {
          riskAssessment: { hazard: true, workCenter: true },
          responsible: true,
          responsibleEmployee: true,
        },
        order: { dueDate: 'ASC', createdAt: 'DESC' },
      }),
      this.employeeRepository
        .createQueryBuilder('employee')
        .innerJoin('employee.workCenter', 'workCenter')
        .where('workCenter.company_id = :companyId', { companyId })
        .andWhere('employee.is_active = true')
        .orderBy('employee.first_name', 'ASC')
        .addOrderBy('employee.last_name', 'ASC')
        .getMany(),
      this.standardContext.resolve(
        companyId,
        new Date(),
        SharedComplianceDomain.CONTROL_MEASURES,
      ),
    ]);
    const evidence = await this.evidenceService.listDomainEvidence(
      companyId,
      EvidenceTargetType.CONTROL_MEASURE,
      measures.map((measure) => measure.id),
    );
    for (const measure of measures) {
      measure.evidence = evidence.filter(
        (item) => item.targetId === measure.id,
      );
    }

    const measureCountByRisk = new Map<string, number>();
    for (const measure of measures) {
      measureCountByRisk.set(
        measure.riskAssessmentId,
        (measureCountByRisk.get(measure.riskAssessmentId) ?? 0) + 1,
      );
    }
    const riskViews = risks.map((risk) =>
      this.toRiskView(risk, measureCountByRisk.get(risk.id) ?? 0),
    );
    const coverage = summarizeRiskCoverage(
      riskViews.map((risk) => ({
        id: risk.id,
        level: risk.intervention_level,
        measureCount: risk.measure_count,
      })),
    );
    const measureViews = measures.map((measure) => this.toMeasureView(measure));

    return {
      risks: riskViews,
      measures: measureViews,
      workers: workers.map((worker) => ({
        id: worker.id,
        name: `${worker.firstName} ${worker.lastName}`.trim(),
        document_number: worker.documentNumber,
      })),
      summary: {
        total: measureViews.length,
        pending: measureViews.filter(
          (item) => item.status !== ControlStatus.COMPLETED,
        ).length,
        completed: measureViews.filter(
          (item) => item.status === ControlStatus.COMPLETED,
        ).length,
        overdue: measureViews.filter((item) => item.is_overdue).length,
        unassigned: measureViews.filter((item) => !item.responsible_name)
          .length,
        priority_risks: coverage.priorityRiskCount,
        uncovered_priority_risks: coverage.uncoveredPriorityRiskCount,
      },
      standard_context: {
        applicable_article: context.applicableArticle,
        standard_codes: context.standardCodes,
      },
      validation_scope:
        'El seguimiento refleja medidas y evidencias registradas. La efectividad debe validarse técnicamente en el lugar de trabajo.',
    };
  }

  async create(
    companyId: string,
    userId: string,
    dto: UpsertControlMeasureDto,
  ) {
    if (dto.status === ControlStatus.COMPLETED) {
      throw this.completionValidation();
    }
    const risk = await this.requireRisk(companyId, dto.riskAssessmentId);
    const responsible = await this.resolveResponsible(
      companyId,
      dto.responsibleEmployeeId,
      dto.responsibleName,
    );
    await this.measureRepository.save(
      this.measureRepository.create({
        id: randomUUID(),
        companyId,
        riskAssessmentId: risk.id,
        responsibleId: null,
        responsibleEmployeeId: responsible.id,
        responsibleName: responsible.name,
        hierarchyLevel: dto.hierarchyLevel,
        description: dto.description.trim(),
        dueDate: dto.dueDate,
        completionDate: null,
        status: dto.status,
        effectivenessRating: null,
        createdBy: userId,
        updatedBy: userId,
        source: ControlMeasureSource.MANUAL,
        sourceId: null,
      }),
    );
    return this.getOverview(companyId);
  }

  async update(
    companyId: string,
    userId: string,
    measureId: string,
    dto: UpsertControlMeasureDto,
  ) {
    const measure = await this.measureRepository.findOne({
      where: { id: measureId, companyId },
    });
    if (!measure) throw new NotFoundException();
    this.assertManuallyManaged(measure);
    await this.requireRisk(companyId, dto.riskAssessmentId);
    const responsible = await this.resolveResponsible(
      companyId,
      dto.responsibleEmployeeId,
      dto.responsibleName,
    );
    if (
      dto.status === ControlStatus.COMPLETED &&
      measure.status !== ControlStatus.COMPLETED
    ) {
      throw this.completionValidation();
    }
    Object.assign(measure, {
      riskAssessmentId: dto.riskAssessmentId,
      responsibleId: null,
      responsibleEmployeeId: responsible.id,
      responsibleName: responsible.name,
      hierarchyLevel: dto.hierarchyLevel,
      description: dto.description.trim(),
      dueDate: dto.dueDate,
      status: dto.status,
      completionDate:
        dto.status === ControlStatus.COMPLETED ? measure.completionDate : null,
      effectivenessRating:
        dto.status === ControlStatus.COMPLETED
          ? measure.effectivenessRating
          : null,
      updatedBy: userId,
    });
    await this.measureRepository.save(measure);
    return this.getOverview(companyId);
  }

  async uploadEvidence(
    companyId: string,
    userId: string,
    measureId: string,
    file: UploadedControlMeasureFile,
  ) {
    const existing = await this.requireMeasure(companyId, measureId);
    this.assertManuallyManaged(existing);
    const context = await this.standardContext.resolve(
      companyId,
      existing.dueDate,
      SharedComplianceDomain.CONTROL_MEASURES,
    );
    await this.evidenceService.saveDomainEvidence({
      companyId,
      actorId: userId,
      validityYear: Number(existing.dueDate.slice(0, 4)),
      classification: 'execution_support',
      sensitivity: EvidenceSensitivity.INTERNAL,
      target: { type: EvidenceTargetType.CONTROL_MEASURE, id: measureId },
      standardCodes: context.standardCodes,
      file,
      withinTransaction: async (manager) => {
        const measure = await manager.getRepository(ControlMeasure).findOne({
          where: { id: measureId, companyId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!measure) throw new NotFoundException();
      },
    });
    return this.getOverview(companyId);
  }

  async complete(
    companyId: string,
    userId: string,
    measureId: string,
    dto: CompleteControlMeasureDto,
    file?: UploadedControlMeasureFile,
  ) {
    const completionDate =
      dto.completionDate ?? new Date().toISOString().slice(0, 10);
    const current = await this.requireMeasure(companyId, measureId);
    this.assertManuallyManaged(current);
    if (completionDate > new Date().toISOString().slice(0, 10)) {
      throw new ValidationException([
        {
          field: 'completion_date',
          message: 'La fecha de ejecución no puede estar en el futuro.',
        },
      ]);
    }
    const persistCompletion = async (manager: EntityManager) => {
      const measures = manager.getRepository(ControlMeasure);
      const measure = await measures.findOne({
        where: { id: measureId, companyId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!measure) throw new NotFoundException();
      measure.status = ControlStatus.COMPLETED;
      measure.completionDate = completionDate;
      measure.effectivenessRating = dto.effectivenessRating ?? null;
      measure.updatedBy = userId;
      await measures.save(measure);
    };
    if (file) {
      const measure = await this.requireMeasure(companyId, measureId);
      const context = await this.standardContext.resolve(
        companyId,
        measure.dueDate,
        SharedComplianceDomain.CONTROL_MEASURES,
      );
      await this.evidenceService.saveDomainEvidence({
        companyId,
        actorId: userId,
        validityYear: Number(measure.dueDate.slice(0, 4)),
        classification: 'execution_support',
        sensitivity: EvidenceSensitivity.INTERNAL,
        target: { type: EvidenceTargetType.CONTROL_MEASURE, id: measureId },
        standardCodes: context.standardCodes,
        file,
        withinTransaction: persistCompletion,
      });
    } else {
      const hasEvidence = await this.evidenceService.hasCurrentDomainEvidence(
        companyId,
        EvidenceTargetType.CONTROL_MEASURE,
        measureId,
      );
      if (!hasEvidence) throw this.completionValidation();
      await this.dataSource.transaction(persistCompletion);
    }
    return this.getOverview(companyId);
  }

  async downloadEvidence(
    companyId: string,
    actorId: string,
    evidenceId: string,
  ) {
    return this.evidenceService.downloadVersion(companyId, actorId, evidenceId);
  }

  private async requireRisk(companyId: string, riskId: string) {
    const risk = await this.riskRepository.findOne({
      where: { id: riskId, companyId },
    });
    if (!risk) throw new NotFoundException();
    return risk;
  }

  private async requireMeasure(companyId: string, measureId: string) {
    const measure = await this.measureRepository.findOne({
      where: { id: measureId, companyId },
    });
    if (!measure) throw new NotFoundException();
    return measure;
  }

  private async resolveResponsible(
    companyId: string,
    employeeId?: string,
    name?: string,
  ): Promise<{ id: string | null; name: string | null }> {
    if (!employeeId) return { id: null, name: name?.trim() || null };
    const employee = await this.employeeRepository.findOne({
      where: { id: employeeId },
      relations: { workCenter: true },
    });
    if (!employee || employee.workCenter.companyId !== companyId) {
      throw new ValidationException([
        {
          field: 'responsible_employee_id',
          message: 'El responsable no pertenece a esta empresa.',
        },
      ]);
    }
    return {
      id: employee.id,
      name: `${employee.firstName} ${employee.lastName}`.trim(),
    };
  }

  private toRiskView(risk: RiskAssessment, measureCount: number) {
    return {
      id: risk.id,
      hazard_name: risk.hazard.name,
      process_name: risk.processName,
      activity: risk.activity,
      work_center_name: risk.workCenter?.name ?? 'Sin centro de trabajo',
      intervention_level: risk.interventionLevel,
      nr: risk.nr,
      measure_count: measureCount,
      requires_measure: requiresPriorityMeasure(risk.interventionLevel),
      has_measure: measureCount > 0,
    };
  }

  private toMeasureView(measure: ControlMeasure) {
    const evidence = measure.evidence
      .slice()
      .sort((left, right) => right.version - left.version);
    const currentEvidence = evidence.find((item) => item.isCurrent) ?? null;
    const evaluation = evaluateControlMeasure({
      status: measure.status,
      dueDate: measure.dueDate,
      hasEvidence: Boolean(currentEvidence),
    });
    return {
      id: measure.id,
      risk: this.toRiskView(measure.riskAssessment, 0),
      hierarchy_level: measure.hierarchyLevel,
      description: measure.description,
      responsible_employee_id: measure.responsibleEmployeeId,
      responsible_name:
        measure.responsibleName ??
        (measure.responsible ? this.userName(measure.responsible) : null),
      due_date: measure.dueDate,
      completion_date: measure.completionDate,
      status: measure.status,
      is_overdue: evaluation.isOverdue,
      can_complete:
        measure.source === ControlMeasureSource.MANUAL &&
        evaluation.canComplete,
      effectiveness_rating: measure.effectivenessRating,
      source: measure.source,
      source_id: measure.sourceId,
      current_evidence: currentEvidence
        ? this.toEvidenceView(currentEvidence)
        : null,
      evidence_history: evidence.map((item) => this.toEvidenceView(item)),
    };
  }

  private toEvidenceView(evidence: EvidenceVersionView) {
    return {
      id: evidence.id,
      original_name: evidence.originalName,
      mime_type: evidence.mimeType,
      size_bytes: evidence.sizeBytes,
      version: evidence.version,
      is_current: evidence.isCurrent,
      uploaded_by_name: evidence.uploadedByName ?? '',
      uploaded_at: evidence.uploadedAt,
    };
  }

  private completionValidation(): ValidationException {
    return new ValidationException([
      {
        field: 'file',
        message:
          'Adjunta una evidencia antes de marcar la medida como completada.',
      },
    ]);
  }

  private assertManuallyManaged(measure: ControlMeasure): void {
    if (measure.source === ControlMeasureSource.INVESTIGATION_ACTION) {
      throw new ConflictException(
        'Esta medida se actualiza desde el seguimiento de la investigación.',
      );
    }
  }

  private userName(user: User): string {
    return `${user.firstName} ${user.lastName}`.trim() || user.email;
  }
}
