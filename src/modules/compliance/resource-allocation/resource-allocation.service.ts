import { ForbiddenException } from '@common/exceptions/forbidden.exception';
import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { AnnualPlanActivity } from '@modules/compliance/annual-plan/entities/annual-plan-activity.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { SharedStandardContextService } from '../cycles/services/shared-standard-context.service';
import { LegalRepresentative } from '../legal-representative/entities/legal-representative.entity';
import { UpsertResourceAllocationItemDto } from './resource-allocation.dto';
import { ResourceAllocationApproval } from './entities/resource-allocation-approval.entity';
import { ResourceAllocationItem } from './entities/resource-allocation-item.entity';
import { ResourceAllocation } from './entities/resource-allocation.entity';
import {
  RESOURCE_ALLOCATION_DECLARATION_TEXT,
  RESOURCE_ALLOCATION_DECLARATION_VERSION,
  ResourceAllocationStatus,
  type ResourceAllocationSnapshotItem,
} from './resource-allocation.types';
import {
  evaluateResourceAllocation,
  validateResourceAllocationItem,
} from './services/resource-allocation-policy';
import { ResourceAllocationSnapshotService } from './services/resource-allocation-snapshot.service';

@Injectable()
export class ResourceAllocationService {
  constructor(
    @InjectRepository(ResourceAllocation)
    private readonly allocationRepository: Repository<ResourceAllocation>,
    @InjectRepository(ResourceAllocationItem)
    private readonly itemRepository: Repository<ResourceAllocationItem>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(AnnualPlanActivity)
    private readonly activityRepository: Repository<AnnualPlanActivity>,
    @InjectRepository(LegalRepresentative)
    private readonly representativeRepository: Repository<LegalRepresentative>,
    private readonly dataSource: DataSource,
    private readonly snapshotService: ResourceAllocationSnapshotService,
    private readonly standardContext: SharedStandardContextService,
  ) {}

  async overview(companyId: string, userId: string, requestedYear?: number) {
    const year = this.validateYear(requestedYear ?? new Date().getFullYear());
    const applicableArticle = await this.requireArticleNine(companyId, year);
    const [allocation, workers, activities, representative] = await Promise.all(
      [
        this.allocationRepository.findOne({
          where: { companyId, year },
          relations: {
            items: { annualPlanActivity: true },
            approvals: { acceptingUser: true },
          },
        }),
        this.employeeRepository
          .createQueryBuilder('employee')
          .innerJoinAndSelect('employee.workCenter', 'workCenter')
          .where('workCenter.company_id = :companyId', { companyId })
          .andWhere('employee.is_active = true')
          .orderBy('employee.first_name', 'ASC')
          .addOrderBy('employee.last_name', 'ASC')
          .getMany(),
        this.activityRepository.find({
          where: { companyId, plan: { year } },
          order: { title: 'ASC' },
        }),
        this.representativeRepository.findOne({
          where: { companyId },
          relations: { user: true },
        }),
      ],
    );

    const items =
      allocation?.items
        .slice()
        .sort((left, right) => left.category.localeCompare(right.category)) ??
      [];
    const evaluation = evaluateResourceAllocation(
      items,
      allocation?.status === ResourceAllocationStatus.APPROVED,
    );
    const latestApproval = allocation?.approvals
      .slice()
      .sort((left, right) => right.version - left.version)[0];

    return {
      year,
      allocation: allocation
        ? {
            id: allocation.id,
            year: allocation.year,
            current_version: allocation.currentVersion,
            status: allocation.status,
            items: items.map((item) => this.itemView(item)),
          }
        : null,
      summary: {
        item_count: evaluation.itemCount,
        planned_total: evaluation.plannedTotal,
        executed_total: evaluation.executedTotal,
        available_total: evaluation.availableTotal,
        execution_percentage: evaluation.executionPercentage,
        has_overspend: evaluation.hasOverspend,
        preparation: evaluation.preparation,
      },
      workers: workers.map((worker) => ({
        id: worker.id,
        first_name: worker.firstName,
        last_name: worker.lastName,
        document_number: worker.documentNumber,
      })),
      annual_plan_activities: activities.map((activity) => ({
        id: activity.id,
        title: activity.title,
        status: activity.status,
      })),
      approval: {
        status: !allocation
          ? 'missing_allocation'
          : allocation.status === ResourceAllocationStatus.APPROVED
            ? 'approved'
            : latestApproval
              ? 'revision_pending'
              : 'pending_approval',
        can_approve: Boolean(
          allocation &&
          items.length > 0 &&
          allocation.status === ResourceAllocationStatus.DRAFT &&
          representative?.user.isActive &&
          representative.userId === userId,
        ),
        representative_name: representative
          ? `${representative.user.firstName} ${representative.user.lastName}`.trim()
          : null,
        declaration: RESOURCE_ALLOCATION_DECLARATION_TEXT,
        latest: latestApproval
          ? {
              version: latestApproval.version,
              accepted_at: latestApproval.acceptedAt,
              accepted_by:
                `${latestApproval.acceptingUser.firstName} ${latestApproval.acceptingUser.lastName}`.trim(),
              role: latestApproval.roleSnapshot,
              snapshot_hash: latestApproval.snapshotHash,
              is_current:
                allocation?.status === ResourceAllocationStatus.APPROVED &&
                latestApproval.version === allocation.currentVersion,
            }
          : null,
      },
      standard_context: {
        applicable_article: applicableArticle,
        standard_codes: ['ART9-02'],
      },
      validation_scope:
        'La preparación refleja partidas y aprobación registradas; no certifica por sí sola el cumplimiento.',
    };
  }

  async upsertItem(
    companyId: string,
    userId: string,
    year: number,
    itemId: string,
    dto: UpsertResourceAllocationItemDto,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const errors = validateResourceAllocationItem(dto);
    if (errors.length > 0) throw new ValidationException(errors);
    await this.validateResponsible(companyId, dto.responsibleEmployeeId);
    const activity = await this.validateActivity(
      companyId,
      year,
      dto.annualPlanActivityId,
    );

    await this.dataSource.transaction(async (manager) => {
      const allocations = manager.getRepository(ResourceAllocation);
      const items = manager.getRepository(ResourceAllocationItem);
      let allocation = await allocations.findOne({
        where: { companyId, year },
      });
      if (!allocation) {
        allocation = allocations.create({
          id: randomUUID(),
          companyId,
          year,
          currentVersion: 1,
          status: ResourceAllocationStatus.DRAFT,
          createdBy: userId,
          updatedBy: userId,
        });
        await allocations.save(allocation);
      } else {
        allocation = await allocations.findOneOrFail({
          where: { id: allocation.id },
          lock: { mode: 'pessimistic_write' },
        });
        this.openRevision(allocation, userId);
        await allocations.save(allocation);
      }

      const existing = await items.findOne({
        where: { id: itemId, allocationId: allocation.id, companyId },
      });
      const item =
        existing ??
        items.create({
          id: itemId,
          allocationId: allocation.id,
          companyId,
          createdBy: userId,
        });
      Object.assign(item, {
        resourceType: dto.resourceType,
        category: dto.category.trim(),
        description: dto.description.trim(),
        fundingSource: dto.fundingSource.trim(),
        plannedAmount: dto.plannedAmount,
        executedAmount: dto.executedAmount,
        responsibleEmployeeId: dto.responsibleEmployeeId ?? null,
        responsibleName: dto.responsibleName.trim(),
        annualPlanActivityId: activity?.id ?? null,
        updatedBy: userId,
      });
      await items.save(item);
    });
    return this.overview(companyId, userId, year);
  }

  async removeItem(
    companyId: string,
    userId: string,
    year: number,
    itemId: string,
  ) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    await this.dataSource.transaction(async (manager) => {
      const allocations = manager.getRepository(ResourceAllocation);
      const items = manager.getRepository(ResourceAllocationItem);
      const item = await items.findOne({
        where: { id: itemId, companyId, allocation: { year } },
      });
      if (!item) throw new NotFoundException();
      const allocation = await allocations.findOneOrFail({
        where: { id: item.allocationId, companyId },
        lock: { mode: 'pessimistic_write' },
      });
      this.openRevision(allocation, userId);
      await allocations.save(allocation);
      await items.softDelete(item.id);
    });
    return this.overview(companyId, userId, year);
  }

  async approve(companyId: string, userId: string, year: number) {
    this.validateYear(year);
    await this.requireArticleNine(companyId, year);
    const representative = await this.representativeRepository.findOne({
      where: { companyId },
      relations: { user: true },
    });
    if (
      !representative ||
      !representative.user.isActive ||
      representative.userId !== userId
    ) {
      throw new ForbiddenException();
    }

    await this.dataSource.transaction(async (manager) => {
      const allocations = manager.getRepository(ResourceAllocation);
      const allocation = await allocations.findOne({
        where: { companyId, year },
        relations: { items: { annualPlanActivity: true } },
        lock: {
          mode: 'pessimistic_write',
          tables: ['sst_resource_allocations'],
        },
      });
      if (!allocation) {
        throw new ValidationException([
          {
            field: 'items',
            message: 'Agrega al menos una partida antes de aprobar.',
          },
        ]);
      }
      if (allocation.status === ResourceAllocationStatus.APPROVED) return;
      if (allocation.items.length === 0) {
        throw new ValidationException([
          {
            field: 'items',
            message: 'Agrega al menos una partida antes de aprobar.',
          },
        ]);
      }

      const snapshot = this.snapshotService.build({
        allocationId: allocation.id,
        companyId,
        year,
        version: allocation.currentVersion,
        items: allocation.items.map((item) => this.snapshotItem(item)),
      });
      await manager.getRepository(ResourceAllocationApproval).save(
        manager.getRepository(ResourceAllocationApproval).create({
          id: randomUUID(),
          companyId,
          allocationId: allocation.id,
          version: allocation.currentVersion,
          representativeId: representative.id,
          acceptedBy: userId,
          acceptedAt: new Date(),
          roleSnapshot: representative.jobTitle,
          declarationVersion: RESOURCE_ALLOCATION_DECLARATION_VERSION,
          declarationText: RESOURCE_ALLOCATION_DECLARATION_TEXT,
          snapshot,
          snapshotHash: this.snapshotService.hash(snapshot),
        }),
      );
      allocation.status = ResourceAllocationStatus.APPROVED;
      allocation.updatedBy = userId;
      await allocations.save(allocation);
    });
    return this.overview(companyId, userId, year);
  }

  private itemView(item: ResourceAllocationItem) {
    return {
      id: item.id,
      resource_type: item.resourceType,
      category: item.category,
      description: item.description,
      funding_source: item.fundingSource,
      planned_amount: item.plannedAmount,
      executed_amount: item.executedAmount,
      responsible_employee_id: item.responsibleEmployeeId,
      responsible_name: item.responsibleName,
      annual_plan_activity_id: item.annualPlanActivityId,
      annual_plan_activity_title: item.annualPlanActivity?.title ?? null,
    };
  }

  private snapshotItem(
    item: ResourceAllocationItem,
  ): ResourceAllocationSnapshotItem {
    return {
      id: item.id,
      resourceType: item.resourceType,
      category: item.category,
      description: item.description,
      fundingSource: item.fundingSource,
      plannedAmount: item.plannedAmount,
      executedAmount: item.executedAmount,
      responsibleEmployeeId: item.responsibleEmployeeId,
      responsibleName: item.responsibleName,
      annualPlanActivityId: item.annualPlanActivityId,
      annualPlanActivityTitle: item.annualPlanActivity?.title ?? null,
    };
  }

  private openRevision(allocation: ResourceAllocation, userId: string): void {
    if (allocation.status === ResourceAllocationStatus.APPROVED) {
      allocation.currentVersion += 1;
      allocation.status = ResourceAllocationStatus.DRAFT;
    }
    allocation.updatedBy = userId;
  }

  private async validateResponsible(
    companyId: string,
    employeeId?: string,
  ): Promise<void> {
    if (!employeeId) return;
    const employee = await this.employeeRepository.findOne({
      where: { id: employeeId },
      relations: { workCenter: true },
    });
    if (!employee || employee.workCenter.companyId !== companyId) {
      throw new ValidationException([
        {
          field: 'responsible_employee_id',
          message: 'La persona responsable no está disponible.',
        },
      ]);
    }
  }

  private async validateActivity(
    companyId: string,
    year: number,
    activityId?: string,
  ) {
    if (!activityId) return null;
    const activity = await this.activityRepository.findOne({
      where: { id: activityId, companyId, plan: { year } },
      relations: { plan: true },
    });
    if (!activity) {
      throw new ValidationException([
        {
          field: 'annual_plan_activity_id',
          message: 'La actividad del plan no está disponible.',
        },
      ]);
    }
    return activity;
  }

  private async requireArticleNine(
    companyId: string,
    year: number,
  ): Promise<number> {
    const article = await this.standardContext.resolveApplicableArticle(
      companyId,
      `${year}-01-01`,
    );
    if (article !== 9) {
      throw new ValidationException([
        {
          field: 'year',
          message:
            'La asignación de recursos de este módulo corresponde al Artículo 9.',
        },
      ]);
    }
    return article;
  }

  private validateYear(year: number): number {
    const currentYear = new Date().getFullYear();
    if (!Number.isInteger(year) || year < 2000 || year > currentYear + 1) {
      throw new ValidationException([
        {
          field: 'year',
          message: 'Selecciona una vigencia válida hasta el siguiente año.',
        },
      ]);
    }
    return year;
  }
}
