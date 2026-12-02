import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { User } from '@modules/access-control/users/user.entity';
import { Hazard } from '@modules/risk-management/hazards/hazard.entity';
import { Position } from '@modules/organization-structure/positions/position.entity';
import { WorkArea } from '@modules/organization-structure/work-areas/work-area.entity';
import { WorkCenter } from '@modules/organization-structure/work-centers/work-center.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, IsNull, Repository } from 'typeorm';
import { RiskStatus } from '../common/utils/enums';
import {
  CreateOrUpdateRiskAssessmentDto,
  RiskAssessmentQueryDto,
} from './dtos/create-or-update.dto';
import {
  RiskAssessmentCatalogDto,
  RiskAssessmentResponseDto,
} from './dtos/risk-assessment-response.dto';
import { RiskAssessment } from './risk-assessment.entity';
import { RiskMatrixWorkflowService } from './risk-matrix-workflow.service';
import { evaluateRisk } from './services/risk-assessment-evaluator';

type RiskAssessmentWithRelations = RiskAssessment & {
  workCenter: WorkCenter;
  workArea: WorkArea | null;
  position: Position | null;
  hazard: Hazard & { hazardFamily: { name: string } };
  responsible: User;
};

@Injectable()
export class RiskAssessmentService {
  constructor(
    @InjectRepository(RiskAssessment)
    private readonly repository: Repository<RiskAssessment>,
    @InjectRepository(WorkCenter)
    private readonly workCenterRepository: Repository<WorkCenter>,
    @InjectRepository(WorkArea)
    private readonly workAreaRepository: Repository<WorkArea>,
    @InjectRepository(Position)
    private readonly positionRepository: Repository<Position>,
    @InjectRepository(Hazard)
    private readonly hazardRepository: Repository<Hazard>,
    private readonly workflowService: RiskMatrixWorkflowService,
  ) {}

  async findAllForTenant(query: RiskAssessmentQueryDto, tenantId: string) {
    const alias = 'assessment';
    const qb = this.repository
      .createQueryBuilder(alias)
      .innerJoinAndSelect(`${alias}.workCenter`, 'workCenter')
      .leftJoinAndSelect(`${alias}.workArea`, 'workArea')
      .leftJoinAndSelect(`${alias}.position`, 'position')
      .innerJoinAndSelect(`${alias}.hazard`, 'hazard')
      .innerJoinAndSelect('hazard.hazardFamily', 'hazardFamily')
      .innerJoinAndSelect(`${alias}.responsible`, 'responsible')
      .where(`${alias}.companyId = :tenantId`, { tenantId });

    if (query.search) {
      qb.andWhere(
        new Brackets((search) => {
          search
            .where(`${alias}.processName ILIKE :search`, {
              search: `%${query.search}%`,
            })
            .orWhere(`${alias}.activity ILIKE :search`, {
              search: `%${query.search}%`,
            })
            .orWhere('hazard.name ILIKE :search', {
              search: `%${query.search}%`,
            });
        }),
      );
    }

    if (query.intervention_level) {
      qb.andWhere(`${alias}.interventionLevel = :interventionLevel`, {
        interventionLevel: query.intervention_level,
      });
    }
    if (query.status) {
      qb.andWhere(`${alias}.status = :status`, { status: query.status });
    }
    if (query.work_center_id) {
      qb.andWhere(`${alias}.workCenterId = :workCenterId`, {
        workCenterId: query.work_center_id,
      });
    }

    const limit = query.limit ?? 20;
    const offset = query.offset ?? 0;
    qb.skip(offset).take(limit).orderBy(`${alias}.updatedAt`, 'DESC');

    const [entities, total] = await qb.getManyAndCount();
    return {
      data: entities.map((entity) =>
        this.toResponse(entity as RiskAssessmentWithRelations),
      ),
      total,
      limit,
      offset,
    };
  }

  async getCatalog(tenantId: string): Promise<RiskAssessmentCatalogDto> {
    const [workCenters, workAreas, positions, hazards] = await Promise.all([
      this.workCenterRepository.find({
        where: { companyId: tenantId, isActive: true },
        order: { name: 'ASC' },
      }),
      this.workAreaRepository
        .createQueryBuilder('workArea')
        .innerJoin('workArea.workCenter', 'workCenter')
        .where('workCenter.companyId = :tenantId', { tenantId })
        .orderBy('workArea.name', 'ASC')
        .getMany(),
      this.positionRepository
        .createQueryBuilder('position')
        .innerJoin('position.workCenter', 'workCenter')
        .where('workCenter.companyId = :tenantId', { tenantId })
        .andWhere('position.isActive = true')
        .orderBy('position.name', 'ASC')
        .getMany(),
      this.hazardRepository
        .createQueryBuilder('hazard')
        .innerJoinAndSelect('hazard.hazardFamily', 'hazardFamily')
        .where(
          new Brackets((scope) => {
            scope
              .where('hazard.companyId = :tenantId', { tenantId })
              .orWhere('hazard.companyId IS NULL');
          }),
        )
        .orderBy('hazardFamily.name', 'ASC')
        .addOrderBy('hazard.name', 'ASC')
        .getMany(),
    ]);

    return {
      work_centers: workCenters.map(({ id, name }) => ({ id, name })),
      work_areas: workAreas.map(({ id, name, workCenterId }) => ({
        id,
        name,
        work_center_id: workCenterId,
      })),
      positions: positions.map(({ id, name, workCenterId }) => ({
        id,
        name,
        work_center_id: workCenterId,
      })),
      hazards: hazards.map((hazard) => ({
        id: hazard.id,
        name: hazard.name,
        family_name: hazard.hazardFamily.name,
        possible_effects: hazard.possibleEffects,
      })),
    };
  }

  async createForTenant(
    id: string,
    dto: CreateOrUpdateRiskAssessmentDto,
    tenantId: string,
    userId: string,
  ): Promise<RiskAssessmentResponseDto> {
    await this.validateReferences(dto, tenantId);
    const entity = new RiskAssessment();
    entity.id = id;
    entity.companyId = tenantId;
    entity.responsibleId = userId;
    this.applyDto(entity, dto);
    await this.workflowService.mutateDraft(tenantId, userId, async (manager) =>
      manager.getRepository(RiskAssessment).save(entity),
    );
    return this.findResponseById(id, tenantId);
  }

  async updateForTenant(
    id: string,
    dto: CreateOrUpdateRiskAssessmentDto,
    tenantId: string,
    userId: string,
  ): Promise<RiskAssessmentResponseDto> {
    const entity = await this.repository.findOne({
      where: { id, companyId: tenantId },
    });
    if (!entity) this.throwAssessmentNotFound(id);

    await this.validateReferences(dto, tenantId);
    this.applyDto(entity, dto);
    await this.workflowService.mutateDraft(tenantId, userId, async (manager) =>
      manager.getRepository(RiskAssessment).save(entity),
    );
    return this.findResponseById(id, tenantId);
  }

  private async validateReferences(
    dto: CreateOrUpdateRiskAssessmentDto,
    tenantId: string,
  ): Promise<void> {
    const [workCenter, workArea, position, hazard] = await Promise.all([
      this.workCenterRepository.findOne({
        where: { id: dto.work_center_id, companyId: tenantId },
      }),
      dto.work_area_id
        ? this.workAreaRepository.findOne({
            where: { id: dto.work_area_id },
            relations: { workCenter: true },
          })
        : null,
      dto.position_id
        ? this.positionRepository.findOne({
            where: { id: dto.position_id },
            relations: { workCenter: true },
          })
        : null,
      this.hazardRepository.findOne({
        where: [
          { id: dto.hazard_id, companyId: tenantId },
          { id: dto.hazard_id, companyId: IsNull() },
        ],
      }),
    ]);

    const errors: { field: string; message: string }[] = [];
    if (!workCenter) {
      errors.push({
        field: 'work_center_id',
        message: 'Selecciona un centro de trabajo válido de la empresa.',
      });
    }
    if (
      dto.work_area_id &&
      (!workArea ||
        workArea.workCenter?.companyId !== tenantId ||
        workArea.workCenterId !== dto.work_center_id)
    ) {
      errors.push({
        field: 'work_area_id',
        message: 'El área no pertenece al centro de trabajo seleccionado.',
      });
    }
    if (
      dto.position_id &&
      (!position ||
        position.workCenter?.companyId !== tenantId ||
        position.workCenterId !== dto.work_center_id)
    ) {
      errors.push({
        field: 'position_id',
        message: 'El cargo no pertenece al centro de trabajo seleccionado.',
      });
    }
    if (!hazard) {
      errors.push({
        field: 'hazard_id',
        message: 'Selecciona un peligro válido del catálogo.',
      });
    }
    if (
      dto.last_review_date &&
      dto.next_review_date &&
      dto.next_review_date < dto.last_review_date
    ) {
      errors.push({
        field: 'next_review_date',
        message: 'La próxima revisión no puede ser anterior a la valoración.',
      });
    }
    if (errors.length) throw new ValidationException(errors);
  }

  private applyDto(
    entity: RiskAssessment,
    dto: CreateOrUpdateRiskAssessmentDto,
  ): void {
    entity.workCenterId = dto.work_center_id;
    entity.workAreaId = dto.work_area_id ?? null;
    entity.positionId = dto.position_id ?? null;
    entity.hazardId = dto.hazard_id;
    entity.processName = dto.process_name.trim();
    entity.activity = dto.activity.trim();
    entity.isRoutine = dto.is_routine;
    entity.workersExposed = dto.workers_exposed;
    entity.existingControls = dto.existing_controls?.trim() || null;
    entity.nd = dto.nd;
    entity.ne = dto.ne;
    const result = evaluateRisk(dto.nd, dto.ne, dto.nc);
    entity.np = result.np;
    entity.nc = dto.nc;
    entity.nr = result.nr;
    entity.interventionLevel = result.interventionLevel;
    entity.acceptability = result.acceptability;
    entity.status = dto.status ?? entity.status ?? RiskStatus.IDENTIFIED;
    entity.lastReviewDate = dto.last_review_date ?? this.today();
    entity.nextReviewDate =
      dto.next_review_date ?? this.addOneYear(entity.lastReviewDate);
  }

  private async findResponseById(
    id: string,
    tenantId: string,
  ): Promise<RiskAssessmentResponseDto> {
    const entity = await this.repository.findOne({
      where: { id, companyId: tenantId },
      relations: {
        workCenter: true,
        workArea: true,
        position: true,
        hazard: { hazardFamily: true },
        responsible: true,
      },
    });
    if (!entity) this.throwAssessmentNotFound(id);
    return this.toResponse(entity as RiskAssessmentWithRelations);
  }

  private toResponse(
    entity: RiskAssessmentWithRelations,
  ): RiskAssessmentResponseDto {
    const today = this.today();
    return {
      id: entity.id,
      company_id: entity.companyId,
      work_center_id: entity.workCenterId!,
      work_center_name: entity.workCenter.name,
      work_area_id: entity.workAreaId,
      work_area_name: entity.workArea?.name ?? null,
      position_id: entity.positionId,
      position_name: entity.position?.name ?? null,
      hazard_id: entity.hazardId,
      hazard_name: entity.hazard.name,
      hazard_family_name: entity.hazard.hazardFamily.name,
      responsible_id: entity.responsibleId,
      responsible_name:
        [entity.responsible.firstName, entity.responsible.lastName]
          .filter(Boolean)
          .join(' ') || entity.responsible.email,
      process_name: entity.processName,
      activity: entity.activity,
      is_routine: entity.isRoutine,
      workers_exposed: entity.workersExposed,
      existing_controls: entity.existingControls,
      nd: entity.nd,
      ne: entity.ne,
      np: entity.np,
      nc: entity.nc,
      nr: entity.nr,
      intervention_level: entity.interventionLevel,
      acceptability: entity.acceptability,
      status: entity.status,
      last_review_date: entity.lastReviewDate,
      next_review_date: entity.nextReviewDate,
      review_overdue: Boolean(
        entity.nextReviewDate && entity.nextReviewDate < today,
      ),
      created_at: entity.createdAt,
      updated_at: entity.updatedAt,
    };
  }

  private today(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private addOneYear(date: string): string {
    const next = new Date(`${date}T00:00:00.000Z`);
    next.setUTCFullYear(next.getUTCFullYear() + 1);
    return next.toISOString().slice(0, 10);
  }

  private throwAssessmentNotFound(id: string): never {
    throw new NotFoundException([
      {
        field: 'id',
        message: `La valoración de riesgo "${id}" no existe en tu empresa.`,
      },
    ]);
  }
}
