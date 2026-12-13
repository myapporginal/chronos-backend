import { ConflictException } from '@common/exceptions/conflict.exception';
import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { EvidenceService } from '@modules/evidence/evidence.service';
import {
  EvidenceFile,
  EvidenceSensitivity,
  EvidenceTargetType,
  EvidenceVersionView,
} from '@modules/evidence/types/evidence.types';
import { WorkArea } from '@modules/organization-structure/work-areas/work-area.entity';
import { WorkCenter } from '@modules/organization-structure/work-centers/work-center.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager, Not, Repository } from 'typeorm';
import { dateInColombia } from '../cycles/services/compliance-cycle-policy';
import { SharedStandardContextService } from '../cycles/services/shared-standard-context.service';
import {
  CreateMaintenanceExecutionDto,
  RescheduleMaintenancePlanDto,
  UpsertMaintenanceAssetDto,
  UpsertMaintenancePlanDto,
} from './maintenance.dto';
import { MaintenanceAsset } from './entities/maintenance-asset.entity';
import { MaintenanceExecution } from './entities/maintenance-execution.entity';
import { MaintenancePlanRevision } from './entities/maintenance-plan-revision.entity';
import { MaintenancePlan } from './entities/maintenance-plan.entity';
import {
  MaintenanceAssetStatus,
  MaintenancePlanProjection,
  MaintenanceTriggerMode,
} from './maintenance.types';
import {
  calculateNextCalendarDue,
  evaluateMaintenanceWorkflow,
  maintenancePlanState,
  validateMaintenanceSchedule,
} from './services/maintenance-policy';

export type UploadedMaintenanceFile = EvidenceFile;

@Injectable()
export class MaintenanceService {
  constructor(
    @InjectRepository(MaintenanceAsset)
    private readonly assetRepository: Repository<MaintenanceAsset>,
    @InjectRepository(MaintenancePlan)
    private readonly planRepository: Repository<MaintenancePlan>,
    @InjectRepository(MaintenancePlanRevision)
    private readonly revisionRepository: Repository<MaintenancePlanRevision>,
    @InjectRepository(MaintenanceExecution)
    private readonly executionRepository: Repository<MaintenanceExecution>,
    @InjectRepository(WorkCenter)
    private readonly workCenterRepository: Repository<WorkCenter>,
    @InjectRepository(WorkArea)
    private readonly workAreaRepository: Repository<WorkArea>,
    private readonly dataSource: DataSource,
    private readonly evidenceService: EvidenceService,
    private readonly standardContext: SharedStandardContextService,
  ) {}

  async overview(companyId: string, year: number) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const [assets, plans, workCenters, workAreas] = await Promise.all([
      this.assetRepository.find({
        where: { companyId },
        relations: { workCenter: true, workArea: true },
        order: { code: 'ASC' },
      }),
      this.planRepository.find({
        where: { companyId, year },
        relations: { asset: true, executions: true },
        order: { nextDueOn: 'ASC', createdAt: 'ASC' },
      }),
      this.workCenterRepository.find({
        where: { companyId, isActive: true },
        order: { name: 'ASC' },
      }),
      this.workAreaRepository.find({
        where: { workCenter: { companyId, isActive: true } },
        relations: { workCenter: true },
        order: { name: 'ASC' },
      }),
    ]);
    const executions = plans.flatMap((plan) => plan.executions ?? []);
    const evidence = await this.evidenceService.listDomainEvidence(
      companyId,
      EvidenceTargetType.MAINTENANCE_EXECUTION,
      executions.map((item) => item.id),
    );
    const evidenceByExecution = this.currentEvidenceByTarget(evidence);
    const referenceDate = this.referenceDate(year);
    const projections = plans.map((plan) => this.planProjection(plan));
    const workflow = evaluateMaintenanceWorkflow({
      activeAssetCount: assets.filter(
        (asset) => asset.status === MaintenanceAssetStatus.ACTIVE,
      ).length,
      plans: projections,
      today: referenceDate,
    });

    return {
      year,
      workflow: {
        next_action: workflow.nextAction,
        asset_count: assets.length,
        active_asset_count: assets.filter(
          (asset) => asset.status === MaintenanceAssetStatus.ACTIVE,
        ).length,
        plan_count: workflow.totalPlans,
        current_count: workflow.currentPlans,
        due_soon_count: workflow.dueSoonPlans,
        overdue_count: workflow.overduePlans,
      },
      references: {
        work_centers: workCenters.map((item) => ({
          id: item.id,
          name: item.name,
        })),
        work_areas: workAreas.map((item) => ({
          id: item.id,
          work_center_id: item.workCenterId,
          name: item.name,
        })),
      },
      assets: assets.map((asset) => ({
        id: asset.id,
        code: asset.code,
        name: asset.name,
        category: asset.category,
        criticality: asset.criticality,
        status: asset.status,
        work_center_id: asset.workCenterId,
        work_center_name: asset.workCenter.name,
        work_area_id: asset.workAreaId,
        work_area_name: asset.workArea?.name ?? null,
        manufacturer: asset.manufacturer,
        model: asset.model,
        serial_number: asset.serialNumber,
        meter_unit: asset.meterUnit,
        current_meter: this.numberOrNull(asset.currentMeter),
        meter_updated_on: asset.meterUpdatedOn,
        notes: asset.notes,
        plan_count: plans.filter((plan) => plan.assetId === asset.id).length,
      })),
      plans: plans.map((plan, index) => ({
        id: plan.id,
        asset_id: plan.assetId,
        asset_code: plan.asset.code,
        asset_name: plan.asset.name,
        name: plan.name,
        responsible_name: plan.responsibleName,
        source_type: plan.sourceType,
        source_reference: plan.sourceReference,
        trigger_mode: plan.triggerMode,
        calendar_interval_value: plan.calendarIntervalValue,
        calendar_interval_unit: plan.calendarIntervalUnit,
        meter_interval: this.numberOrNull(plan.meterInterval),
        meter_unit: plan.meterUnit,
        next_due_on: plan.nextDueOn,
        next_due_meter: this.numberOrNull(plan.nextDueMeter),
        is_active: plan.isActive,
        revision: plan.revision,
        state: maintenancePlanState(projections[index], referenceDate),
        executions: (plan.executions ?? [])
          .slice()
          .sort((left, right) =>
            right.performedOn.localeCompare(left.performedOn),
          )
          .map((execution) => ({
            id: execution.id,
            plan_revision: execution.planRevision,
            performed_on: execution.performedOn,
            meter_reading: this.numberOrNull(execution.meterReading),
            provider_name: execution.providerName,
            report_reference: execution.reportReference,
            result: execution.result,
            scheduled_due_on: execution.scheduledDueOn,
            scheduled_due_meter: this.numberOrNull(execution.scheduledDueMeter),
            next_due_on: execution.nextDueOn,
            next_due_meter: this.numberOrNull(execution.nextDueMeter),
            evidence: this.evidenceView(evidenceByExecution.get(execution.id)),
          })),
      })),
    };
  }

  async upsertAsset(
    companyId: string,
    actorId: string,
    year: number,
    assetId: string,
    dto: UpsertMaintenanceAssetDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    await this.requireLocation(companyId, dto.workCenterId, dto.workAreaId);
    await this.requireUniqueCode(companyId, assetId, dto.code);
    this.validateMeter(dto.meterUnit, dto.currentMeter, dto.meterUpdatedOn);
    const existing = await this.assetRepository.findOne({
      where: { id: assetId, companyId },
    });
    if (!existing) {
      const foreign = await this.assetRepository.exists({
        where: { id: assetId },
      });
      if (foreign) throw new NotFoundException();
    }
    await this.validateMeterUnitChange(companyId, assetId, dto.meterUnit);
    await this.assetRepository.save(
      this.assetRepository.create({
        ...(existing ?? { id: assetId, companyId, createdBy: actorId }),
        workCenterId: dto.workCenterId,
        workAreaId: dto.workAreaId ?? null,
        code: dto.code.trim(),
        name: dto.name.trim(),
        category: dto.category,
        criticality: dto.criticality,
        status: dto.status,
        manufacturer: this.clean(dto.manufacturer),
        model: this.clean(dto.model),
        serialNumber: this.clean(dto.serialNumber),
        meterUnit: this.clean(dto.meterUnit),
        currentMeter: dto.currentMeter ?? null,
        meterUpdatedOn: dto.meterUpdatedOn ?? null,
        notes: this.clean(dto.notes),
        updatedBy: actorId,
      }),
    );
    return this.overview(companyId, year);
  }

  async upsertPlan(
    companyId: string,
    actorId: string,
    year: number,
    planId: string,
    dto: UpsertMaintenancePlanDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const asset = await this.requireAsset(companyId, dto.assetId);
    const values = this.planValues(dto);
    this.validateSchedule(values);
    this.validatePlanMeter(asset, values);
    const existing = await this.planRepository.findOne({
      where: { id: planId, companyId, year },
    });
    if (!existing) {
      const foreign = await this.planRepository.exists({
        where: { id: planId },
      });
      if (foreign) throw new NotFoundException();
    }
    const snapshot = { asset_id: asset.id, year, ...values };
    if (existing && this.sameSnapshot(this.planSnapshot(existing), snapshot)) {
      return this.overview(companyId, year);
    }
    await this.dataSource.transaction(async (manager) => {
      const plans = manager.getRepository(MaintenancePlan);
      const revision = (existing?.revision ?? 0) + 1;
      const saved = await plans.save(
        plans.create({
          ...(existing ?? {
            id: planId,
            companyId,
            year,
            createdBy: actorId,
          }),
          ...values,
          assetId: asset.id,
          revision,
          updatedBy: actorId,
        }),
      );
      await this.saveRevision(
        manager,
        saved,
        actorId,
        this.clean(dto.changeReason) ??
          (existing ? 'Actualización del plan.' : 'Creación del plan.'),
      );
    });
    return this.overview(companyId, year);
  }

  async reschedule(
    companyId: string,
    actorId: string,
    year: number,
    planId: string,
    dto: RescheduleMaintenancePlanDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const plan = await this.requirePlan(companyId, year, planId);
    const candidate = {
      ...this.planProjection(plan),
      nextDueOn: dto.nextDueOn ?? null,
      nextDueMeter: dto.nextDueMeter ?? null,
    };
    this.validateSchedule(candidate);
    if (
      plan.nextDueOn === candidate.nextDueOn &&
      this.numberOrNull(plan.nextDueMeter) === candidate.nextDueMeter
    ) {
      throw new ValidationException([
        {
          field: 'reason',
          message: 'Define un vencimiento diferente para reprogramar.',
        },
      ]);
    }
    await this.dataSource.transaction(async (manager) => {
      plan.nextDueOn = candidate.nextDueOn;
      plan.nextDueMeter = candidate.nextDueMeter;
      plan.revision += 1;
      plan.updatedBy = actorId;
      await manager.getRepository(MaintenancePlan).save(plan);
      await this.saveRevision(manager, plan, actorId, dto.reason.trim());
    });
    return this.overview(companyId, year);
  }

  async createExecution(
    companyId: string,
    actorId: string,
    year: number,
    planId: string,
    executionId: string,
    dto: CreateMaintenanceExecutionDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const duplicate = await this.executionRepository.findOne({
      where: { id: executionId, companyId, planId },
    });
    if (duplicate) return this.overview(companyId, year);
    const foreign = await this.executionRepository.exists({
      where: { id: executionId },
    });
    if (foreign) throw new NotFoundException();
    const plan = await this.requirePlan(companyId, year, planId);
    this.validateExecution(plan, dto, year);
    const next = this.nextSchedule(plan, dto);
    await this.dataSource.transaction(async (manager) => {
      const executions = manager.getRepository(MaintenanceExecution);
      await executions.save(
        executions.create({
          id: executionId,
          companyId,
          assetId: plan.assetId,
          planId: plan.id,
          planRevision: plan.revision,
          planSnapshot: this.planSnapshot(plan),
          scheduledDueOn: plan.nextDueOn,
          scheduledDueMeter: plan.nextDueMeter,
          performedOn: dto.performedOn,
          meterReading: dto.meterReading ?? null,
          providerName: dto.providerName.trim(),
          reportReference: dto.reportReference.trim(),
          result: dto.result.trim(),
          nextDueOn: next.nextDueOn,
          nextDueMeter: next.nextDueMeter,
          createdBy: actorId,
        }),
      );
      await this.advancePlan(manager, plan, actorId, next);
      await this.advanceAssetMeter(manager, plan.asset, actorId, dto);
    });
    return this.overview(companyId, year);
  }

  async uploadEvidence(
    companyId: string,
    actorId: string,
    year: number,
    executionId: string,
    file: UploadedMaintenanceFile,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const execution = await this.executionRepository.findOne({
      where: { id: executionId, companyId, plan: { year } },
    });
    if (!execution) throw new NotFoundException();
    await this.evidenceService.saveDomainEvidence({
      companyId,
      actorId,
      validityYear: year,
      classification: 'maintenance_report',
      sensitivity: EvidenceSensitivity.INTERNAL,
      target: {
        type: EvidenceTargetType.MAINTENANCE_EXECUTION,
        id: execution.id,
      },
      standardCodes: ['ART9-17'],
      file,
    });
    return this.overview(companyId, year);
  }

  downloadEvidence(companyId: string, actorId: string, evidenceId: string) {
    return this.evidenceService.downloadDomainVersion(
      companyId,
      actorId,
      evidenceId,
      EvidenceTargetType.MAINTENANCE_EXECUTION,
    );
  }

  private planProjection(plan: MaintenancePlan): MaintenancePlanProjection {
    return {
      triggerMode: plan.triggerMode,
      calendarIntervalValue: plan.calendarIntervalValue,
      calendarIntervalUnit: plan.calendarIntervalUnit,
      meterInterval: this.numberOrNull(plan.meterInterval),
      meterUnit: plan.meterUnit,
      nextDueOn: plan.nextDueOn,
      nextDueMeter: this.numberOrNull(plan.nextDueMeter),
      isActive: plan.isActive,
      assetCurrentMeter: this.numberOrNull(plan.asset.currentMeter),
    };
  }

  private planValues(dto: UpsertMaintenancePlanDto) {
    return {
      name: dto.name.trim(),
      responsibleName: dto.responsibleName.trim(),
      sourceType: dto.sourceType,
      sourceReference: dto.sourceReference.trim(),
      triggerMode: dto.triggerMode,
      calendarIntervalValue: dto.calendarIntervalValue ?? null,
      calendarIntervalUnit: dto.calendarIntervalUnit ?? null,
      meterInterval: dto.meterInterval ?? null,
      meterUnit: this.clean(dto.meterUnit),
      nextDueOn: dto.nextDueOn ?? null,
      nextDueMeter: dto.nextDueMeter ?? null,
      isActive: dto.isActive,
    };
  }

  private planSnapshot(plan: MaintenancePlan): Record<string, unknown> {
    return {
      asset_id: plan.assetId,
      year: plan.year,
      name: plan.name,
      responsibleName: plan.responsibleName,
      sourceType: plan.sourceType,
      sourceReference: plan.sourceReference,
      triggerMode: plan.triggerMode,
      calendarIntervalValue: plan.calendarIntervalValue,
      calendarIntervalUnit: plan.calendarIntervalUnit,
      meterInterval: this.numberOrNull(plan.meterInterval),
      meterUnit: plan.meterUnit,
      nextDueOn: plan.nextDueOn,
      nextDueMeter: this.numberOrNull(plan.nextDueMeter),
      isActive: plan.isActive,
      revision: plan.revision,
    };
  }

  private async advancePlan(
    manager: EntityManager,
    plan: MaintenancePlan,
    actorId: string,
    next: { nextDueOn: string | null; nextDueMeter: number | null },
  ): Promise<void> {
    plan.nextDueOn = next.nextDueOn;
    plan.nextDueMeter = next.nextDueMeter;
    plan.revision += 1;
    plan.updatedBy = actorId;
    await manager.getRepository(MaintenancePlan).save(plan);
    await this.saveRevision(
      manager,
      plan,
      actorId,
      'Ejecución registrada y próximo ciclo calculado.',
    );
  }

  private async advanceAssetMeter(
    manager: EntityManager,
    asset: MaintenanceAsset,
    actorId: string,
    dto: CreateMaintenanceExecutionDto,
  ): Promise<void> {
    if (dto.meterReading === undefined || dto.meterReading === null) return;
    asset.currentMeter = dto.meterReading;
    asset.meterUpdatedOn = dto.performedOn;
    asset.updatedBy = actorId;
    await manager.getRepository(MaintenanceAsset).save(asset);
  }

  private nextSchedule(
    plan: MaintenancePlan,
    dto: CreateMaintenanceExecutionDto,
  ) {
    const calendar =
      plan.calendarIntervalValue && plan.calendarIntervalUnit
        ? calculateNextCalendarDue(
            dto.performedOn,
            plan.calendarIntervalValue,
            plan.calendarIntervalUnit,
          )
        : null;
    const meter =
      plan.meterInterval !== null &&
      dto.meterReading !== undefined &&
      dto.meterReading !== null
        ? dto.meterReading + Number(plan.meterInterval)
        : null;
    return {
      nextDueOn: dto.nextDueOn ?? calendar,
      nextDueMeter: dto.nextDueMeter ?? meter,
    };
  }

  private validateExecution(
    plan: MaintenancePlan,
    dto: CreateMaintenanceExecutionDto,
    year: number,
  ): void {
    if (!plan.isActive) {
      throw new ValidationException([
        {
          field: 'plan_id',
          message: 'Activa el plan antes de registrar una ejecución.',
        },
      ]);
    }
    if (!dto.performedOn.startsWith(`${year}-`)) {
      throw new ValidationException([
        {
          field: 'performed_on',
          message: 'La ejecución debe pertenecer a la vigencia seleccionada.',
        },
      ]);
    }
    if (dto.performedOn > dateInColombia(new Date()).slice(0, 10)) {
      throw new ValidationException([
        {
          field: 'performed_on',
          message: 'La ejecución no puede estar en el futuro.',
        },
      ]);
    }
    if (plan.triggerMode !== MaintenanceTriggerMode.CALENDAR) {
      if (dto.meterReading === undefined || dto.meterReading === null) {
        throw new ValidationException([
          {
            field: 'meter_reading',
            message: 'Registra la lectura del medidor.',
          },
        ]);
      }
      const current = this.numberOrNull(plan.asset.currentMeter);
      if (current !== null && dto.meterReading < current) {
        throw new ValidationException([
          {
            field: 'meter_reading',
            message: 'La lectura no puede ser menor que la registrada.',
          },
        ]);
      }
    }
  }

  private validateSchedule(
    schedule:
      | MaintenancePlanProjection
      | ReturnType<MaintenanceService['planValues']>,
  ): void {
    const errors = validateMaintenanceSchedule(schedule);
    if (errors.length) {
      throw new ValidationException(
        errors.map((message) => ({ field: 'schedule', message })),
      );
    }
  }

  private validatePlanMeter(
    asset: MaintenanceAsset,
    values: ReturnType<MaintenanceService['planValues']>,
  ): void {
    if (values.triggerMode === MaintenanceTriggerMode.CALENDAR) return;
    if (
      !asset.meterUnit ||
      asset.meterUnit.toLowerCase() !== values.meterUnit?.toLowerCase()
    ) {
      throw new ValidationException([
        {
          field: 'meter_unit',
          message:
            'La unidad del plan debe coincidir con el medidor configurado en el activo.',
        },
      ]);
    }
  }

  private validateMeter(
    unit?: string | null,
    value?: number | null,
    updatedOn?: string | null,
  ): void {
    if (value === undefined || value === null) return;
    const errors = [];
    if (!unit?.trim())
      errors.push({
        field: 'meter_unit',
        message: 'Define la unidad del medidor.',
      });
    if (!updatedOn)
      errors.push({
        field: 'meter_updated_on',
        message: 'Define la fecha de la lectura.',
      });
    if (errors.length) throw new ValidationException(errors);
  }

  private async validateMeterUnitChange(
    companyId: string,
    assetId: string,
    unit?: string | null,
  ): Promise<void> {
    const plans = await this.planRepository.find({
      where: {
        companyId,
        assetId,
        isActive: true,
        triggerMode: Not(MaintenanceTriggerMode.CALENDAR),
      },
    });
    if (
      plans.some(
        (plan) =>
          plan.meterUnit?.toLowerCase() !==
          (unit?.trim().toLowerCase() ?? null),
      )
    ) {
      throw new ConflictException(
        'La unidad del activo está siendo utilizada por un plan de mantenimiento activo.',
      );
    }
  }

  private async requireLocation(
    companyId: string,
    workCenterId: string,
    workAreaId?: string | null,
  ): Promise<void> {
    const center = await this.workCenterRepository.findOne({
      where: { id: workCenterId, companyId },
    });
    if (!center) throw new NotFoundException();
    if (!workAreaId) return;
    const area = await this.workAreaRepository.findOne({
      where: { id: workAreaId, workCenterId },
    });
    if (!area) throw new NotFoundException();
  }

  private async requireUniqueCode(
    companyId: string,
    assetId: string,
    code: string,
  ) {
    const duplicate = await this.assetRepository
      .createQueryBuilder('asset')
      .where('asset.company_id = :companyId', { companyId })
      .andWhere('LOWER(asset.code) = LOWER(:code)', { code: code.trim() })
      .andWhere('asset.id <> :assetId', { assetId })
      .getOne();
    if (duplicate) {
      throw new ConflictException('Ya existe un activo con este código.', [
        { field: 'code', message: 'Usa un código diferente.' },
      ]);
    }
  }

  private async requireAsset(companyId: string, assetId: string) {
    const asset = await this.assetRepository.findOne({
      where: { id: assetId, companyId },
    });
    if (!asset) throw new NotFoundException();
    return asset;
  }

  private async requirePlan(companyId: string, year: number, planId: string) {
    const plan = await this.planRepository.findOne({
      where: { id: planId, companyId, year },
      relations: { asset: true },
    });
    if (!plan) throw new NotFoundException();
    return plan;
  }

  private async saveRevision(
    manager: EntityManager,
    plan: MaintenancePlan,
    actorId: string,
    reason: string,
  ): Promise<void> {
    const revisions = manager.getRepository(MaintenancePlanRevision);
    await revisions.save(
      revisions.create({
        id: randomUUID(),
        companyId: plan.companyId,
        planId: plan.id,
        revision: plan.revision,
        changeReason: reason,
        snapshot: this.planSnapshot(plan),
        changedBy: actorId,
      }),
    );
  }

  private currentEvidenceByTarget(items: EvidenceVersionView[]) {
    return new Map(
      items
        .filter((item) => item.isCurrent)
        .map((item) => [item.targetId, item]),
    );
  }

  private evidenceView(item?: EvidenceVersionView) {
    if (!item) return null;
    return {
      id: item.id,
      name: item.originalName,
      hash: item.contentHash,
      uploaded_at: item.uploadedAt,
    };
  }

  private async requireArticleNine(companyId: string, year: number) {
    const article = await this.standardContext.resolveApplicableArticle(
      companyId,
      `${year}-12-31`,
    );
    if (article !== 9) throw new NotFoundException();
  }

  private validateYear(year: number): void {
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      throw new ValidationException([
        { field: 'year', message: 'Selecciona una vigencia válida.' },
      ]);
    }
  }

  private referenceDate(year: number): string {
    const today = dateInColombia(new Date()).slice(0, 10);
    const currentYear = Number(today.slice(0, 4));
    if (year < currentYear) return `${year}-12-31`;
    if (year > currentYear) return `${year}-01-01`;
    return today;
  }

  private numberOrNull(value: number | string | null): number | null {
    return value === null ? null : Number(value);
  }

  private clean(value?: string | null): string | null {
    const cleaned = value?.trim();
    return cleaned ? cleaned : null;
  }

  private sameSnapshot(
    left: Record<string, unknown>,
    right: Record<string, unknown>,
  ): boolean {
    const leftComparable = { ...left };
    delete leftComparable.revision;
    return JSON.stringify(leftComparable) === JSON.stringify(right);
  }
}
