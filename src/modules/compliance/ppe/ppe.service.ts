import { ConflictException } from '@common/exceptions/conflict.exception';
import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { SstTraining } from '@modules/compliance/trainings/entities/sst-training.entity';
import { EvidenceService } from '@modules/evidence/evidence.service';
import {
  EvidenceFile,
  EvidenceSensitivity,
  EvidenceTargetType,
  EvidenceVersionView,
} from '@modules/evidence/types/evidence.types';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { Position } from '@modules/organization-structure/positions/position.entity';
import { RiskAssessment } from '@modules/risk-management/risk-assessment/risk-assessment.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager, In, Not, Repository } from 'typeorm';
import { dateInColombia } from '../cycles/services/compliance-cycle-policy';
import { SharedStandardContextService } from '../cycles/services/shared-standard-context.service';
import {
  CreatePpeDeliveryDto,
  CreatePpeReplacementDto,
  UpsertPpeItemDto,
  UpsertPpeMatrixEntryDto,
} from './ppe.dto';
import { PpeDeliveryItem } from './entities/ppe-delivery-item.entity';
import { PpeDelivery } from './entities/ppe-delivery.entity';
import { PpeItem } from './entities/ppe-item.entity';
import { PpeMatrixEntry } from './entities/ppe-matrix-entry.entity';
import { PpeMatrixRevision } from './entities/ppe-matrix-revision.entity';
import { PpeReplacement } from './entities/ppe-replacement.entity';
import {
  PpeDeliveryItemStatus,
  PpeReplacementReason,
  type PpeReplacementRule,
} from './ppe.types';
import {
  calculatePpeDueDates,
  evaluatePpeWorkflow,
  validatePpeReplacementReason,
  validatePpeReplacementRule,
} from './services/ppe-policy';

export type UploadedPpeFile = EvidenceFile;

interface PpeMatrixReferences {
  position: Position;
  risk: RiskAssessment;
  item: PpeItem;
  training: SstTraining | null;
}

interface PpeMatrixValues {
  positionId: string;
  riskAssessmentId: string;
  ppeItemId: string;
  trainingId: string | null;
  quantity: number;
  sizeGuidance: string | null;
  usageInstructions: string;
  isActive: boolean;
}

@Injectable()
export class PpeService {
  constructor(
    @InjectRepository(PpeItem)
    private readonly itemRepository: Repository<PpeItem>,
    @InjectRepository(PpeMatrixEntry)
    private readonly matrixRepository: Repository<PpeMatrixEntry>,
    @InjectRepository(PpeMatrixRevision)
    private readonly revisionRepository: Repository<PpeMatrixRevision>,
    @InjectRepository(PpeDelivery)
    private readonly deliveryRepository: Repository<PpeDelivery>,
    @InjectRepository(PpeDeliveryItem)
    private readonly deliveryItemRepository: Repository<PpeDeliveryItem>,
    @InjectRepository(PpeReplacement)
    private readonly replacementRepository: Repository<PpeReplacement>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(Position)
    private readonly positionRepository: Repository<Position>,
    @InjectRepository(RiskAssessment)
    private readonly riskRepository: Repository<RiskAssessment>,
    @InjectRepository(SstTraining)
    private readonly trainingRepository: Repository<SstTraining>,
    private readonly dataSource: DataSource,
    private readonly evidenceService: EvidenceService,
    private readonly standardContext: SharedStandardContextService,
  ) {}

  async overview(companyId: string, year: number) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const [items, matrix, employees, positions, risks, trainings, deliveries] =
      await Promise.all([
        this.itemRepository.find({
          where: { companyId },
          order: { name: 'ASC' },
        }),
        this.matrixRepository.find({
          where: { companyId, year },
          relations: {
            position: true,
            riskAssessment: { hazard: true },
            item: true,
            training: true,
          },
          order: { createdAt: 'ASC' },
        }),
        this.employeeRepository.find({
          where: { workCenter: { companyId }, isActive: true },
          relations: { position: true, workCenter: true },
          order: { firstName: 'ASC', lastName: 'ASC' },
        }),
        this.positionRepository.find({
          where: { workCenter: { companyId }, isActive: true },
          relations: { workCenter: true },
          order: { name: 'ASC' },
        }),
        this.riskRepository.find({
          where: { companyId },
          relations: {
            hazard: true,
            position: true,
            workCenter: true,
            workArea: true,
          },
          order: { createdAt: 'ASC' },
        }),
        this.trainingRepository.find({
          where: { companyId },
          order: { scheduledAt: 'DESC' },
        }),
        this.deliveryRepository.find({
          where: { companyId, year },
          relations: {
            employee: { position: true, workCenter: true },
            items: { ppeItem: true, matrixEntry: true, replacements: true },
          },
          order: { deliveredOn: 'DESC', createdAt: 'DESC' },
        }),
      ]);
    const evidence = await this.evidenceService.listDomainEvidence(
      companyId,
      EvidenceTargetType.PPE_DELIVERY,
      deliveries.map((item) => item.id),
    );
    const evidenceByDelivery = this.currentEvidenceByTarget(evidence);
    const activeMatrix = this.activeMatrixEntries(matrix);
    const activeDeliveryItems = this.currentDeliveryItems(deliveries);
    const uncoveredWorkerCount = this.uncoveredWorkerCount(
      employees,
      activeMatrix,
      activeDeliveryItems,
    );
    const alerts = this.replacementAlerts(activeDeliveryItems, year);
    const overdueCount = alerts.filter(
      (alert) => alert.state === 'overdue',
    ).length;
    const activeItemCount = items.filter((item) => item.isActive).length;
    const workflow = evaluatePpeWorkflow({
      activeItemCount,
      activeMatrixEntryCount: activeMatrix.length,
      overdueReplacementCount: overdueCount,
      uncoveredWorkerCount,
    });

    return {
      year,
      workflow: {
        next_action: workflow,
        item_count: items.length,
        active_item_count: activeItemCount,
        matrix_entry_count: activeMatrix.length,
        delivery_count: deliveries.length,
        uncovered_worker_count: uncoveredWorkerCount,
        overdue_replacement_count: overdueCount,
        due_soon_count: alerts.filter((alert) => alert.state === 'due_soon')
          .length,
      },
      references: this.referenceViews(
        year,
        positions,
        risks,
        employees,
        trainings,
      ),
      items: items.map((item) => this.itemView(item)),
      matrix: matrix.map((entry) => this.matrixView(entry)),
      deliveries: deliveries.map((delivery) =>
        this.deliveryView(delivery, evidenceByDelivery),
      ),
      replacement_alerts: alerts,
    };
  }

  async upsertItem(
    companyId: string,
    actorId: string,
    year: number,
    itemId: string,
    dto: UpsertPpeItemDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const errors = validatePpeReplacementRule(this.ruleFromDto(dto));
    if (errors.length) {
      throw new ValidationException(
        errors.map((message) => ({ field: 'replacement_rule', message })),
      );
    }
    const duplicate = await this.itemRepository
      .createQueryBuilder('item')
      .where('item.company_id = :companyId', { companyId })
      .andWhere('LOWER(item.code) = LOWER(:code)', { code: dto.code.trim() })
      .andWhere('item.id <> :itemId', { itemId })
      .getOne();
    if (duplicate)
      throw new ConflictException('Ya existe un EPP con ese código.');
    const existing = await this.itemRepository.findOne({
      where: { id: itemId, companyId },
    });
    await this.rejectForeignId(this.itemRepository, itemId, existing);
    await this.itemRepository.save(
      this.itemRepository.create({
        ...(existing ?? { id: itemId, companyId, createdBy: actorId }),
        code: dto.code.trim(),
        name: dto.name.trim(),
        category: dto.category,
        manufacturer: this.clean(dto.manufacturer),
        reference: this.clean(dto.reference),
        standardReference: dto.standardReference.trim(),
        requiresSize: dto.requiresSize,
        requiresSerial: dto.requiresSerial,
        ...this.ruleFromDto(dto),
        isActive: dto.isActive,
        updatedBy: actorId,
      }),
    );
    return this.overview(companyId, year);
  }

  async upsertMatrixEntry(
    companyId: string,
    actorId: string,
    year: number,
    entryId: string,
    dto: UpsertPpeMatrixEntryDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const references = await this.resolveMatrixReferences(companyId, dto);
    const existing = await this.matrixRepository.findOne({
      where: { id: entryId, companyId, year },
    });
    await this.rejectForeignId(this.matrixRepository, entryId, existing);
    const values = this.matrixValues(dto, references);
    await this.ensureMatrixAssignmentIsUnique(companyId, year, entryId, values);
    await this.persistMatrixVersion(
      companyId,
      actorId,
      year,
      entryId,
      existing,
      values,
      dto,
    );
    return this.overview(companyId, year);
  }

  async createDelivery(
    companyId: string,
    actorId: string,
    year: number,
    deliveryId: string,
    dto: CreatePpeDeliveryDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const existing = await this.deliveryRepository.findOne({
      where: { id: deliveryId, companyId, year },
    });
    if (existing) return this.overview(companyId, year);
    await this.rejectForeignId(this.deliveryRepository, deliveryId, existing);
    const employee = await this.requireEmployee(companyId, dto.employeeId);
    this.validateDateInYear(dto.deliveredOn, year, 'delivered_on');
    const entryIds = dto.items.map((item) => item.matrixEntryId);
    if (new Set(entryIds).size !== entryIds.length) {
      throw new ValidationException([
        {
          field: 'items',
          message:
            'Cada asignación de la matriz puede entregarse una sola vez.',
        },
      ]);
    }
    const selectedEntries = await this.matrixRepository.find({
      where: { companyId, year, id: In(entryIds) },
      relations: { item: true },
    });
    if (
      selectedEntries.length !== entryIds.length ||
      selectedEntries.some(
        (entry) =>
          !entry.isActive ||
          entry.positionId !== employee.positionId ||
          !entry.item.isActive,
      )
    ) {
      throw new ValidationException([
        {
          field: 'items',
          message: 'Selecciona EPP vigentes para el cargo del trabajador.',
        },
      ]);
    }
    const byId = new Map(selectedEntries.map((entry) => [entry.id, entry]));
    dto.items.forEach((line, index) =>
      this.validateDeliveryLine(
        byId.get(line.matrixEntryId)!.item,
        line,
        index,
      ),
    );
    await this.dataSource.transaction(async (manager) => {
      const delivery = await manager.getRepository(PpeDelivery).save(
        manager.getRepository(PpeDelivery).create({
          id: deliveryId,
          companyId,
          year,
          employeeId: employee.id,
          deliveredOn: dto.deliveredOn,
          deliveredByName: dto.deliveredByName.trim(),
          acceptedAt: new Date(),
          acceptedByName: this.employeeName(employee),
          acceptanceStatement:
            'Recibí los elementos relacionados y la información para su uso, cuidado y reposición.',
          createdBy: actorId,
        }),
      );
      const rows = dto.items.map((line) => {
        const entry = byId.get(line.matrixEntryId)!;
        return this.deliveryItem(
          manager,
          delivery.id,
          entry,
          dto.deliveredOn,
          line,
        );
      });
      await manager.getRepository(PpeDeliveryItem).save(rows);
    });
    return this.overview(companyId, year);
  }

  async createReplacement(
    companyId: string,
    actorId: string,
    year: number,
    replacementId: string,
    dto: CreatePpeReplacementDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const duplicate = await this.replacementRepository.findOne({
      where: { id: replacementId, companyId, year },
    });
    if (duplicate) return this.overview(companyId, year);
    await this.rejectForeignId(
      this.replacementRepository,
      replacementId,
      duplicate,
    );
    const original = await this.deliveryItemRepository.findOne({
      where: { id: dto.originalItemId, delivery: { companyId, year } },
      relations: {
        delivery: { employee: true },
        ppeItem: true,
        matrixEntry: true,
      },
    });
    if (!original || original.status !== PpeDeliveryItemStatus.ACTIVE)
      throw new NotFoundException();
    const reasonErrors = validatePpeReplacementReason(
      dto.reason,
      this.ruleFromItem(original.ppeItem),
    );
    if (reasonErrors.length) {
      throw new ValidationException(
        reasonErrors.map((message) => ({ field: 'reason', message })),
      );
    }
    this.validateDateInYear(dto.occurredOn, year, 'occurred_on');
    this.validateDeliveryLine(original.ppeItem, dto, 0);
    await this.dataSource.transaction(async (manager) => {
      const deliveryId = randomUUID();
      await manager.getRepository(PpeDelivery).save(
        manager.getRepository(PpeDelivery).create({
          id: deliveryId,
          companyId,
          year,
          employeeId: original.delivery.employeeId,
          deliveredOn: dto.occurredOn,
          deliveredByName: dto.deliveredByName.trim(),
          acceptedAt: new Date(),
          acceptedByName: this.employeeName(original.delivery.employee),
          acceptanceStatement:
            'Recibí el elemento de reposición y la información para su uso, cuidado y reposición.',
          createdBy: actorId,
        }),
      );
      const replacementItem = this.deliveryItemFromItem(
        manager,
        deliveryId,
        original.ppeItem,
        original.matrixEntryId,
        original.quantity,
        dto.occurredOn,
        dto,
      );
      await manager.getRepository(PpeDeliveryItem).save(replacementItem);
      original.status = this.replacedStatus(dto.reason);
      await manager.getRepository(PpeDeliveryItem).save(original);
      await manager.getRepository(PpeReplacement).save(
        manager.getRepository(PpeReplacement).create({
          id: replacementId,
          companyId,
          year,
          originalItemId: original.id,
          replacementItemId: replacementItem.id,
          reason: dto.reason,
          occurredOn: dto.occurredOn,
          notes: dto.notes.trim(),
          createdBy: actorId,
        }),
      );
    });
    return this.overview(companyId, year);
  }

  async uploadEvidence(
    companyId: string,
    actorId: string,
    year: number,
    deliveryId: string,
    file: UploadedPpeFile,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const delivery = await this.deliveryRepository.findOne({
      where: { id: deliveryId, companyId, year },
    });
    if (!delivery) throw new NotFoundException();
    await this.evidenceService.saveDomainEvidence({
      companyId,
      actorId,
      validityYear: year,
      classification: 'ppe_delivery_receipt',
      sensitivity: EvidenceSensitivity.INTERNAL,
      target: { type: EvidenceTargetType.PPE_DELIVERY, id: delivery.id },
      standardCodes: ['ART9-18'],
      file,
    });
    return this.overview(companyId, year);
  }

  downloadEvidence(companyId: string, actorId: string, evidenceId: string) {
    return this.evidenceService.downloadDomainVersion(
      companyId,
      actorId,
      evidenceId,
      EvidenceTargetType.PPE_DELIVERY,
    );
  }

  private async resolveMatrixReferences(
    companyId: string,
    dto: UpsertPpeMatrixEntryDto,
  ): Promise<PpeMatrixReferences> {
    const [position, risk, item, training] = await Promise.all([
      this.positionRepository.findOne({
        where: { id: dto.positionId, workCenter: { companyId } },
      }),
      this.riskRepository.findOne({
        where: { id: dto.riskAssessmentId, companyId },
      }),
      this.itemRepository.findOne({
        where: { id: dto.ppeItemId, companyId, isActive: true },
      }),
      dto.trainingId
        ? this.trainingRepository.findOne({
            where: { id: dto.trainingId, companyId },
          })
        : Promise.resolve(null),
    ]);
    if (!position || !risk || !item || (dto.trainingId && !training)) {
      throw new NotFoundException();
    }
    if (risk.positionId !== position.id) {
      throw new ValidationException([
        {
          field: 'risk_assessment_id',
          message: 'El riesgo seleccionado no corresponde al cargo.',
        },
      ]);
    }
    return { position, risk, item, training };
  }

  private matrixValues(
    dto: UpsertPpeMatrixEntryDto,
    references: PpeMatrixReferences,
  ): PpeMatrixValues {
    return {
      positionId: references.position.id,
      riskAssessmentId: references.risk.id,
      ppeItemId: references.item.id,
      trainingId: references.training?.id ?? null,
      quantity: dto.quantity,
      sizeGuidance: this.clean(dto.sizeGuidance),
      usageInstructions: dto.usageInstructions.trim(),
      isActive: dto.isActive,
    };
  }

  private async ensureMatrixAssignmentIsUnique(
    companyId: string,
    year: number,
    entryId: string,
    values: PpeMatrixValues,
  ): Promise<void> {
    const duplicate = await this.matrixRepository.findOne({
      where: {
        companyId,
        year,
        positionId: values.positionId,
        riskAssessmentId: values.riskAssessmentId,
        ppeItemId: values.ppeItemId,
        id: Not(entryId),
      },
    });
    if (duplicate) {
      throw new ConflictException(
        'Ese EPP ya está asignado al cargo y riesgo.',
      );
    }
  }

  private async persistMatrixVersion(
    companyId: string,
    actorId: string,
    year: number,
    entryId: string,
    existing: PpeMatrixEntry | null,
    values: PpeMatrixValues,
    dto: UpsertPpeMatrixEntryDto,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const revision = (existing?.revision ?? 0) + 1;
      const entries = manager.getRepository(PpeMatrixEntry);
      const saved = await entries.save(
        entries.create({
          ...(existing ?? { id: entryId, companyId, year, createdBy: actorId }),
          ...values,
          revision,
          updatedBy: actorId,
        }),
      );
      const revisions = manager.getRepository(PpeMatrixRevision);
      await revisions.save(
        revisions.create({
          id: randomUUID(),
          companyId,
          matrixEntryId: saved.id,
          revision,
          changeReason: this.matrixChangeReason(existing, dto.changeReason),
          snapshot: { year, ...values },
          changedBy: actorId,
        }),
      );
    });
  }

  private matrixChangeReason(
    existing: PpeMatrixEntry | null,
    reason?: string,
  ): string {
    return (
      this.clean(reason) ??
      (existing
        ? 'Actualización de la matriz de EPP.'
        : 'Creación de la asignación.')
    );
  }

  private activeMatrixEntries(matrix: PpeMatrixEntry[]): PpeMatrixEntry[] {
    return matrix.filter((entry) => entry.isActive && entry.item.isActive);
  }

  private currentDeliveryItems(deliveries: PpeDelivery[]) {
    return deliveries.flatMap((delivery) =>
      delivery.items
        .filter((item) => item.status === PpeDeliveryItemStatus.ACTIVE)
        .map((item) => ({ item, employee: delivery.employee })),
    );
  }

  private uncoveredWorkerCount(
    employees: Employee[],
    activeMatrix: PpeMatrixEntry[],
    currentItems: Array<{ item: PpeDeliveryItem; employee: Employee }>,
  ): number {
    return employees.filter((employee) => {
      if (!employee.positionId) return false;
      const requiredItems = activeMatrix
        .filter((entry) => entry.positionId === employee.positionId)
        .map((entry) => entry.ppeItemId);
      return requiredItems.some(
        (itemId) =>
          !currentItems.some(
            (current) =>
              current.employee.id === employee.id &&
              current.item.ppeItemId === itemId,
          ),
      );
    }).length;
  }

  private replacementAlerts(
    currentItems: Array<{ item: PpeDeliveryItem; employee: Employee }>,
    year: number,
  ) {
    const referenceDate = this.referenceDate(year);
    const dueSoonLimit = this.addDays(referenceDate, 30);
    return currentItems.flatMap(({ item, employee }) => {
      const dueOn = this.nextDueOn(item);
      if (!dueOn) return [];
      return [
        {
          delivery_item_id: item.id,
          employee_id: employee.id,
          employee_name: this.employeeName(employee),
          ppe_item_id: item.ppeItemId,
          ppe_item_name: item.ppeItem.name,
          due_on: dueOn,
          state: this.replacementState(dueOn, referenceDate, dueSoonLimit),
        },
      ];
    });
  }

  private replacementState(
    dueOn: string,
    referenceDate: string,
    dueSoonLimit: string,
  ) {
    if (dueOn <= referenceDate) return 'overdue' as const;
    if (dueOn <= dueSoonLimit) return 'due_soon' as const;
    return 'current' as const;
  }

  private referenceViews(
    year: number,
    positions: Position[],
    risks: RiskAssessment[],
    employees: Employee[],
    trainings: SstTraining[],
  ) {
    return {
      positions: positions.map((position) => ({
        id: position.id,
        name: position.name,
        work_center_id: position.workCenterId,
        work_center_name: position.workCenter.name,
      })),
      risks: risks
        .filter((risk) => risk.positionId)
        .map((risk) => ({
          id: risk.id,
          position_id: risk.positionId,
          hazard_name: risk.hazard.name,
          activity: risk.activity,
          process_name: risk.processName,
          risk_level: risk.nr,
        })),
      employees: employees
        .filter((employee) => employee.positionId)
        .map((employee) => ({
          id: employee.id,
          name: this.employeeName(employee),
          document_number: employee.documentNumber,
          position_id: employee.positionId,
          position_name: employee.position?.name ?? '',
          work_center_name: employee.workCenter.name,
        })),
      trainings: trainings
        .filter((training) => training.scheduledAt.getFullYear() === year)
        .map((training) => ({
          id: training.id,
          title: training.title,
          status: training.status,
          scheduled_at: training.scheduledAt,
        })),
    };
  }

  private matrixView(entry: PpeMatrixEntry) {
    return {
      id: entry.id,
      position_id: entry.positionId,
      position_name: entry.position.name,
      risk_assessment_id: entry.riskAssessmentId,
      hazard_name: entry.riskAssessment.hazard.name,
      risk_level: entry.riskAssessment.nr,
      ppe_item_id: entry.ppeItemId,
      ppe_item_name: entry.item.name,
      training_id: entry.trainingId,
      training_title: entry.training?.title ?? null,
      quantity: entry.quantity,
      size_guidance: entry.sizeGuidance,
      usage_instructions: entry.usageInstructions,
      is_active: entry.isActive,
      revision: entry.revision,
      updated_at: entry.updatedAt,
    };
  }

  private deliveryView(
    delivery: PpeDelivery,
    evidenceByDelivery: Map<string, EvidenceVersionView>,
  ) {
    return {
      id: delivery.id,
      employee_id: delivery.employeeId,
      employee_name: this.employeeName(delivery.employee),
      position_name: delivery.employee.position?.name ?? '',
      delivered_on: delivery.deliveredOn,
      delivered_by_name: delivery.deliveredByName,
      accepted_at: delivery.acceptedAt,
      accepted_by_name: delivery.acceptedByName,
      acceptance_statement: delivery.acceptanceStatement,
      evidence: this.evidenceView(evidenceByDelivery.get(delivery.id)),
      items: delivery.items.map((item) => ({
        id: item.id,
        ppe_item_id: item.ppeItemId,
        ppe_item_name: item.ppeItem.name,
        matrix_entry_id: item.matrixEntryId,
        quantity: item.quantity,
        size: item.size,
        serial_number: item.serialNumber,
        manufacturer_due_on: item.manufacturerDueOn,
        inspection_due_on: item.inspectionDueOn,
        next_due_on: this.nextDueOn(item),
        status: item.status,
      })),
    };
  }

  private deliveryItem(
    manager: EntityManager,
    deliveryId: string,
    entry: PpeMatrixEntry,
    deliveredOn: string,
    line: { size?: string | null; serialNumber?: string | null },
  ) {
    return this.deliveryItemFromItem(
      manager,
      deliveryId,
      entry.item,
      entry.id,
      entry.quantity,
      deliveredOn,
      line,
    );
  }

  private deliveryItemFromItem(
    manager: EntityManager,
    deliveryId: string,
    item: PpeItem,
    matrixEntryId: string | null,
    quantity: number,
    deliveredOn: string,
    line: { size?: string | null; serialNumber?: string | null },
  ) {
    const due = calculatePpeDueDates(deliveredOn, this.ruleFromItem(item));
    return manager.getRepository(PpeDeliveryItem).create({
      id: randomUUID(),
      deliveryId,
      ppeItemId: item.id,
      matrixEntryId,
      quantity,
      size: this.clean(line.size),
      serialNumber: this.clean(line.serialNumber),
      itemSnapshot: this.itemSnapshot(item),
      manufacturerDueOn: due.manufacturerDueOn,
      inspectionDueOn: due.inspectionDueOn,
      status: PpeDeliveryItemStatus.ACTIVE,
    });
  }

  private validateDeliveryLine(
    item: PpeItem,
    line: { size?: string | null; serialNumber?: string | null },
    index: number,
  ) {
    const errors = [];
    if (item.requiresSize && !this.clean(line.size)) {
      errors.push({
        field: `items.${index}.size`,
        message: `Indica la talla de ${item.name}.`,
      });
    }
    if (item.requiresSerial && !this.clean(line.serialNumber)) {
      errors.push({
        field: `items.${index}.serial_number`,
        message: `Indica la serie de ${item.name}.`,
      });
    }
    if (errors.length) throw new ValidationException(errors);
  }

  private async requireEmployee(companyId: string, employeeId: string) {
    const employee = await this.employeeRepository.findOne({
      where: { id: employeeId, workCenter: { companyId }, isActive: true },
      relations: { position: true, workCenter: true },
    });
    if (!employee?.positionId) throw new NotFoundException();
    return employee;
  }

  private ruleFromDto(dto: UpsertPpeItemDto): PpeReplacementRule {
    return {
      manufacturerIntervalDays: dto.manufacturerIntervalDays ?? null,
      inspectionIntervalDays: dto.inspectionIntervalDays ?? null,
      replaceOnDamage: dto.replaceOnDamage,
      replaceOnLoss: dto.replaceOnLoss,
      replaceOnConditionChange: dto.replaceOnConditionChange,
    };
  }

  private ruleFromItem(item: PpeItem): PpeReplacementRule {
    return {
      manufacturerIntervalDays: item.manufacturerIntervalDays,
      inspectionIntervalDays: item.inspectionIntervalDays,
      replaceOnDamage: item.replaceOnDamage,
      replaceOnLoss: item.replaceOnLoss,
      replaceOnConditionChange: item.replaceOnConditionChange,
    };
  }

  private itemSnapshot(item: PpeItem) {
    return {
      id: item.id,
      code: item.code,
      name: item.name,
      category: item.category,
      manufacturer: item.manufacturer,
      reference: item.reference,
      standard_reference: item.standardReference,
      requires_size: item.requiresSize,
      requires_serial: item.requiresSerial,
      replacement_rule: this.ruleFromItem(item),
    };
  }

  private itemView(item: PpeItem) {
    return {
      id: item.id,
      code: item.code,
      name: item.name,
      category: item.category,
      manufacturer: item.manufacturer,
      reference: item.reference,
      standard_reference: item.standardReference,
      requires_size: item.requiresSize,
      requires_serial: item.requiresSerial,
      manufacturer_interval_days: item.manufacturerIntervalDays,
      inspection_interval_days: item.inspectionIntervalDays,
      replace_on_damage: item.replaceOnDamage,
      replace_on_loss: item.replaceOnLoss,
      replace_on_condition_change: item.replaceOnConditionChange,
      is_active: item.isActive,
    };
  }

  private nextDueOn(item: PpeDeliveryItem): string | null {
    return (
      [item.manufacturerDueOn, item.inspectionDueOn]
        .filter((value): value is string => value !== null)
        .sort()[0] ?? null
    );
  }

  private replacedStatus(reason: PpeReplacementReason): PpeDeliveryItemStatus {
    if (reason === PpeReplacementReason.DAMAGE)
      return PpeDeliveryItemStatus.DAMAGED;
    if (reason === PpeReplacementReason.LOSS) return PpeDeliveryItemStatus.LOST;
    return PpeDeliveryItemStatus.REPLACED;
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

  private async rejectForeignId<T extends { id: string }>(
    repository: Repository<T>,
    id: string,
    existing: T | null,
  ) {
    if (!existing && (await repository.exists({ where: { id } as never })))
      throw new NotFoundException();
  }

  private async requireArticleNine(companyId: string, year: number) {
    const article = await this.standardContext.resolveApplicableArticle(
      companyId,
      `${year}-12-31`,
    );
    if (article !== 9) throw new NotFoundException();
  }

  private validateYear(year: number) {
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      throw new ValidationException([
        { field: 'year', message: 'Selecciona una vigencia válida.' },
      ]);
    }
  }

  private validateDateInYear(value: string, year: number, field: string) {
    if (Number(value.slice(0, 4)) !== year) {
      throw new ValidationException([
        { field, message: 'La fecha debe pertenecer a la vigencia.' },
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

  private addDays(value: string, days: number): string {
    const date = new Date(`${value}T00:00:00.000Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  }

  private employeeName(
    employee: Pick<Employee, 'firstName' | 'lastName'>,
  ): string {
    return `${employee.firstName} ${employee.lastName}`.trim();
  }

  private clean(value?: string | null): string | null {
    const cleaned = value?.trim();
    return cleaned ? cleaned : null;
  }
}
