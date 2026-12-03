import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { User } from '@modules/access-control/users/user.entity';
import { PrivateStoragePort } from '@modules/compliance/storage/private-storage.port';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { ControlStatus } from '../common/utils/enums';
import { RiskAssessment } from '../risk-assessment/risk-assessment.entity';
import {
  CompleteControlMeasureDto,
  UpsertControlMeasureDto,
} from './dtos/control-measure.dto';
import { ControlMeasureEvidence } from './control-measure-evidence.entity';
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
    @InjectRepository(ControlMeasureEvidence)
    private readonly evidenceRepository: Repository<ControlMeasureEvidence>,
    @InjectRepository(RiskAssessment)
    private readonly riskRepository: Repository<RiskAssessment>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    private readonly dataSource: DataSource,
    private readonly storage: PrivateStoragePort,
  ) {}

  async getOverview(companyId: string) {
    const [risks, measures, workers] = await Promise.all([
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
          evidence: { uploader: true },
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
    ]);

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
    await this.requireMeasure(companyId, measureId);
    const stored = await this.storage.save({
      tenantId: companyId,
      extension: this.extensionFor(file.mimetype),
      content: file.buffer,
    });
    try {
      await this.dataSource.transaction(async (manager) => {
        const measure = await manager.getRepository(ControlMeasure).findOne({
          where: { id: measureId, companyId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!measure) throw new NotFoundException();
        await this.saveEvidence(
          manager.getRepository(ControlMeasureEvidence),
          companyId,
          userId,
          measureId,
          file,
          stored.key,
        );
      });
    } catch (error) {
      await this.storage.remove(stored.key);
      throw error;
    }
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
    if (completionDate > new Date().toISOString().slice(0, 10)) {
      throw new ValidationException([
        {
          field: 'completion_date',
          message: 'La fecha de ejecución no puede estar en el futuro.',
        },
      ]);
    }
    const stored = file
      ? await this.storage.save({
          tenantId: companyId,
          extension: this.extensionFor(file.mimetype),
          content: file.buffer,
        })
      : null;
    try {
      await this.dataSource.transaction(async (manager) => {
        const measures = manager.getRepository(ControlMeasure);
        const measure = await measures.findOne({
          where: { id: measureId, companyId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!measure) throw new NotFoundException();
        const evidence = manager.getRepository(ControlMeasureEvidence);
        const currentEvidence = await evidence.findOne({
          where: { measureId, isCurrent: true },
        });
        if (!file && !currentEvidence) throw this.completionValidation();
        if (file && stored) {
          await this.saveEvidence(
            evidence,
            companyId,
            userId,
            measureId,
            file,
            stored.key,
          );
        }
        measure.status = ControlStatus.COMPLETED;
        measure.completionDate = completionDate;
        measure.effectivenessRating = dto.effectivenessRating ?? null;
        measure.updatedBy = userId;
        await measures.save(measure);
      });
    } catch (error) {
      if (stored) await this.storage.remove(stored.key);
      throw error;
    }
    return this.getOverview(companyId);
  }

  async downloadEvidence(companyId: string, evidenceId: string) {
    const evidence = await this.evidenceRepository.findOne({
      where: { id: evidenceId, companyId },
    });
    if (!evidence) throw new NotFoundException();
    return { evidence, content: await this.storage.read(evidence.storageKey) };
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

  private async saveEvidence(
    repository: Repository<ControlMeasureEvidence>,
    companyId: string,
    userId: string,
    measureId: string,
    file: UploadedControlMeasureFile,
    storageKey: string,
  ): Promise<void> {
    const latest = await repository.findOne({
      where: { measureId },
      order: { version: 'DESC' },
    });
    await repository.update(
      { measureId, isCurrent: true },
      { isCurrent: false },
    );
    await repository.save(
      repository.create({
        id: randomUUID(),
        companyId,
        measureId,
        originalName: file.originalname.slice(0, 255),
        storageKey,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        version: (latest?.version ?? 0) + 1,
        isCurrent: true,
        uploadedBy: userId,
      }),
    );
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
      can_complete: evaluation.canComplete,
      effectiveness_rating: measure.effectivenessRating,
      current_evidence: currentEvidence
        ? this.toEvidenceView(currentEvidence)
        : null,
      evidence_history: evidence.map((item) => this.toEvidenceView(item)),
    };
  }

  private toEvidenceView(evidence: ControlMeasureEvidence) {
    return {
      id: evidence.id,
      original_name: evidence.originalName,
      mime_type: evidence.mimeType,
      size_bytes: evidence.sizeBytes,
      version: evidence.version,
      is_current: evidence.isCurrent,
      uploaded_by_name: this.userName(evidence.uploader),
      uploaded_at: evidence.createdAt,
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

  private extensionFor(mimeType: string): string {
    if (mimeType === 'application/pdf') return 'pdf';
    if (mimeType === 'image/png') return 'png';
    return 'jpg';
  }

  private userName(user: User): string {
    return `${user.firstName} ${user.lastName}`.trim() || user.email;
  }
}
