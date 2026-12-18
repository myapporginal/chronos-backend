import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { In, Not, Repository } from 'typeorm';
import { MaintenanceAsset } from '../maintenance/entities/maintenance-asset.entity';
import { MaintenancePlan } from '../maintenance/entities/maintenance-plan.entity';
import {
  MaintenanceAssetStatus,
  MaintenancePlanState,
} from '../maintenance/maintenance.types';
import { maintenancePlanState } from '../maintenance/services/maintenance-policy';
import { PpeDeliveryItem } from '../ppe/entities/ppe-delivery-item.entity';
import { PpeItem } from '../ppe/entities/ppe-item.entity';
import { SstTraining } from '../trainings/entities/sst-training.entity';
import { TrainingParticipant } from '../trainings/entities/training-participant.entity';
import {
  TrainingEvaluationResult,
  TrainingStatus,
} from '../trainings/types/training.types';
import { BrigadeOperationalRequirementDto } from './emergency-brigade.dto';
import {
  BrigadeCoverageRequirementSnapshot,
  BrigadeMemberStatus,
  BrigadeMemberSnapshot,
  BrigadeMissingEvidence,
  BrigadeOperationalRequirementSnapshot,
  BrigadeReadinessState,
  EmergencyBrigadeStatus,
} from './emergency-brigade.types';
import { EmergencyBrigadeReadinessProfile } from './entities/emergency-brigade-readiness-profile.entity';
import { EmergencyBrigadeVersion } from './entities/emergency-brigade-version.entity';
import {
  brigadeAssignmentKey,
  evaluateBrigadeAssignmentReadiness,
} from './services/emergency-brigade-policy';

const WARNING_DAYS = 30;

export interface AssignmentView {
  requirement_key: string;
  capability: string;
  capability_label: string;
  state: BrigadeReadinessState;
  missing_evidence: BrigadeMissingEvidence[];
}

@Injectable()
export class EmergencyBrigadeReadinessService {
  constructor(
    @InjectRepository(EmergencyBrigadeReadinessProfile)
    private readonly profileRepository: Repository<EmergencyBrigadeReadinessProfile>,
    @InjectRepository(EmergencyBrigadeVersion)
    private readonly versionRepository: Repository<EmergencyBrigadeVersion>,
    @InjectRepository(SstTraining)
    private readonly trainingRepository: Repository<SstTraining>,
    @InjectRepository(TrainingParticipant)
    private readonly participantRepository: Repository<TrainingParticipant>,
    @InjectRepository(PpeItem)
    private readonly ppeItemRepository: Repository<PpeItem>,
    @InjectRepository(PpeDeliveryItem)
    private readonly deliveryItemRepository: Repository<PpeDeliveryItem>,
    @InjectRepository(MaintenanceAsset)
    private readonly assetRepository: Repository<MaintenanceAsset>,
  ) {}

  async references(companyId: string, today: string) {
    const [trainings, ppeItems, assets] = await Promise.all([
      this.trainingRepository.find({
        where: { companyId, status: Not(TrainingStatus.CANCELLED) },
        order: { scheduledAt: 'DESC' },
      }),
      this.ppeItemRepository.find({
        where: { companyId, isActive: true },
        order: { name: 'ASC' },
      }),
      this.assetRepository.find({
        where: { companyId, status: Not(MaintenanceAssetStatus.RETIRED) },
        relations: { workCenter: true, plans: true },
        order: { name: 'ASC' },
      }),
    ]);
    return {
      trainings: trainings.map((training) => ({
        id: training.id,
        title: training.title,
        status: training.status,
        scheduled_at: training.scheduledAt,
        completed_at: training.completedAt,
      })),
      ppe_items: ppeItems.map((item) => ({
        id: item.id,
        code: item.code,
        name: item.name,
      })),
      collective_assets: assets.map((asset) => ({
        id: asset.id,
        code: asset.code,
        name: asset.name,
        work_center_id: asset.workCenterId,
        work_center_name: asset.workCenter.name,
        status: asset.status,
        maintenance_state: this.assetMaintenanceState(asset, today),
      })),
    };
  }

  async evaluate(version: EmergencyBrigadeVersion | null, today: string) {
    if (!version) return this.emptyEvaluation();
    const profile = await this.profileRepository.findOne({
      where: { companyId: version.companyId, brigadeVersionId: version.id },
    });
    const requirements = profile?.requirements ?? [];
    const evidence = await this.loadEvidence(version, requirements);
    const assignments = new Map<string, AssignmentView[]>();
    const operationalAssignmentKeys = new Set<string>();
    const configuration = new Map(
      requirements.map((requirement) => [
        requirement.requirementKey,
        requirement,
      ]),
    );

    for (const requirement of version.coverageRequirements) {
      this.evaluateRequirementAssignments(
        requirement,
        version.members,
        configuration.get(requirement.key),
        evidence,
        today,
        assignments,
        operationalAssignmentKeys,
      );
    }
    return {
      profile: profile
        ? {
            id: profile.id,
            requirements: profile.requirements.map((requirement) =>
              this.requirementView(requirement),
            ),
            updated_at: profile.updatedAt,
          }
        : null,
      assignments,
      operationalAssignmentKeys,
    };
  }

  async upsert(
    companyId: string,
    userId: string,
    versionId: string,
    rows: BrigadeOperationalRequirementDto[],
  ) {
    const version = await this.versionRepository.findOne({
      where: { id: versionId, companyId },
    });
    if (!version || version.status === EmergencyBrigadeStatus.SUPERSEDED) {
      throw new NotFoundException();
    }
    this.validateRequirementKeys(version, rows);
    const requirements = await this.resolveRequirements(
      companyId,
      version,
      rows,
    );
    const existing = await this.profileRepository.findOne({
      where: { companyId, brigadeVersionId: version.id },
    });
    await this.profileRepository.save(
      this.profileRepository.create({
        ...(existing ?? {
          id: randomUUID(),
          companyId,
          brigadeVersionId: version.id,
        }),
        requirements,
        updatedBy: userId,
      }),
    );
  }

  memberView(memberKey: string, assignments: Map<string, AssignmentView[]>) {
    const items = assignments.get(memberKey) ?? [];
    if (items.length === 0) {
      return {
        readiness: BrigadeReadinessState.GAPS,
        missing_evidence: [
          'training',
          'evaluation',
          'individual_equipment',
          'collective_equipment',
        ] satisfies BrigadeMissingEvidence[],
        assignments: items,
      };
    }
    const missingEvidence = [
      ...new Set(items.flatMap((item) => item.missing_evidence)),
    ];
    const state = items.some(
      (item) => item.state === BrigadeReadinessState.GAPS,
    )
      ? BrigadeReadinessState.GAPS
      : items.some((item) => item.state === BrigadeReadinessState.EXPIRING_SOON)
        ? BrigadeReadinessState.EXPIRING_SOON
        : BrigadeReadinessState.READY;
    return {
      readiness: state,
      missing_evidence: missingEvidence,
      assignments: items,
    };
  }

  private emptyEvaluation() {
    return {
      profile: null,
      assignments: new Map<string, AssignmentView[]>(),
      operationalAssignmentKeys: new Set<string>(),
    };
  }

  private async loadEvidence(
    version: EmergencyBrigadeVersion,
    requirements: BrigadeOperationalRequirementSnapshot[],
  ) {
    const trainingIds = requirements.map(({ trainingId }) => trainingId);
    const ppeItemIds = requirements.flatMap(
      ({ individualPpeItemIds }) => individualPpeItemIds,
    );
    const assetIds = requirements.flatMap(
      ({ collectiveAssetIds }) => collectiveAssetIds,
    );
    const employeeIds = version.members.map(({ employeeId }) => employeeId);
    const [trainings, participants, deliveryItems, assets] = await Promise.all([
      trainingIds.length
        ? this.trainingRepository.find({ where: { id: In(trainingIds) } })
        : [],
      trainingIds.length && employeeIds.length
        ? this.participantRepository.find({
            where: {
              trainingId: In(trainingIds),
              employeeId: In(employeeIds),
            },
          })
        : [],
      ppeItemIds.length && employeeIds.length
        ? this.deliveryItemRepository.find({
            where: {
              ppeItemId: In(ppeItemIds),
              delivery: {
                companyId: version.companyId,
                employeeId: In(employeeIds),
              },
            },
            relations: { delivery: true },
          })
        : [],
      assetIds.length
        ? this.assetRepository.find({
            where: { id: In(assetIds), companyId: version.companyId },
            relations: { plans: true },
          })
        : [],
    ]);
    return { trainings, participants, deliveryItems, assets };
  }

  private evaluateRequirementAssignments(
    requirement: BrigadeCoverageRequirementSnapshot,
    members: BrigadeMemberSnapshot[],
    configured: BrigadeOperationalRequirementSnapshot | undefined,
    evidence: Awaited<
      ReturnType<EmergencyBrigadeReadinessService['loadEvidence']>
    >,
    today: string,
    assignments: Map<string, AssignmentView[]>,
    operationalAssignmentKeys: Set<string>,
  ) {
    const assigned = members.filter((member) =>
      this.matchesRequirement(member, requirement),
    );
    for (const member of assigned) {
      const readiness = configured
        ? this.assignmentReadiness(
            member.employeeId,
            configured,
            evidence,
            today,
          )
        : this.unconfiguredReadiness();
      assignments.set(member.key, [
        ...(assignments.get(member.key) ?? []),
        {
          requirement_key: requirement.key,
          capability: requirement.capability,
          capability_label: requirement.capabilityLabel,
          state: readiness.state,
          missing_evidence: readiness.missingEvidence,
        },
      ]);
      if (readiness.isOperational) {
        operationalAssignmentKeys.add(
          brigadeAssignmentKey(member.key, requirement.key),
        );
      }
    }
  }

  private matchesRequirement(
    member: BrigadeMemberSnapshot,
    requirement: BrigadeCoverageRequirementSnapshot,
  ) {
    return (
      member.status === BrigadeMemberStatus.ACTIVE &&
      member.workCenterId === requirement.workCenterId &&
      member.shiftName === requirement.shiftName &&
      member.capabilities.includes(requirement.capability)
    );
  }

  private assignmentReadiness(
    employeeId: string,
    requirement: BrigadeOperationalRequirementSnapshot,
    evidence: Awaited<
      ReturnType<EmergencyBrigadeReadinessService['loadEvidence']>
    >,
    today: string,
  ) {
    const training = evidence.trainings.find(
      ({ id }) => id === requirement.trainingId,
    );
    const participant = evidence.participants.find(
      (item) =>
        item.trainingId === requirement.trainingId &&
        item.employeeId === employeeId,
    );
    return evaluateBrigadeAssignmentReadiness({
      today,
      warningDays: WARNING_DAYS,
      requirement,
      training: training
        ? {
            completedOn:
              training.completedAt?.toISOString().slice(0, 10) ?? null,
            attended: Boolean(participant?.attendedAt),
            evaluationResult:
              participant?.evaluationResult ?? TrainingEvaluationResult.PENDING,
          }
        : null,
      individualEquipment: evidence.deliveryItems
        .filter(({ delivery }) => delivery.employeeId === employeeId)
        .map((item) => ({
          itemId: item.ppeItemId,
          status: item.status,
          dueOn: this.firstDate(item.manufacturerDueOn, item.inspectionDueOn),
        })),
      collectiveEquipment: evidence.assets.map((asset) => ({
        assetId: asset.id,
        status: asset.status,
        maintenanceState: this.assetMaintenanceState(asset, today),
      })),
    });
  }

  private unconfiguredReadiness() {
    return {
      state: BrigadeReadinessState.GAPS,
      missingEvidence: [
        'training',
        'evaluation',
        'individual_equipment',
        'collective_equipment',
      ] as BrigadeMissingEvidence[],
      isOperational: false,
    };
  }

  private assetMaintenanceState(
    asset: MaintenanceAsset & { plans: MaintenancePlan[] },
    today: string,
  ): MaintenancePlanState | null {
    const states = asset.plans
      .filter(({ isActive }) => isActive)
      .map((plan) =>
        maintenancePlanState(
          {
            isActive: plan.isActive,
            triggerMode: plan.triggerMode,
            calendarIntervalValue: plan.calendarIntervalValue,
            calendarIntervalUnit: plan.calendarIntervalUnit,
            meterInterval: plan.meterInterval,
            meterUnit: plan.meterUnit,
            nextDueOn: plan.nextDueOn,
            nextDueMeter: plan.nextDueMeter,
            assetCurrentMeter: asset.currentMeter,
          },
          today,
        ),
      );
    if (!states.length) return null;
    if (states.includes(MaintenancePlanState.OVERDUE)) {
      return MaintenancePlanState.OVERDUE;
    }
    if (states.includes(MaintenancePlanState.DUE_SOON)) {
      return MaintenancePlanState.DUE_SOON;
    }
    return MaintenancePlanState.CURRENT;
  }

  private validateRequirementKeys(
    version: EmergencyBrigadeVersion,
    rows: BrigadeOperationalRequirementDto[],
  ) {
    const allowed = new Set(version.coverageRequirements.map(({ key }) => key));
    if (
      new Set(rows.map(({ requirementKey }) => requirementKey)).size !==
        rows.length ||
      rows.some(({ requirementKey }) => !allowed.has(requirementKey))
    ) {
      throw new ValidationException([
        {
          field: 'requirements',
          message:
            'Configura una sola preparación para cada cobertura vigente.',
        },
      ]);
    }
  }

  private async resolveRequirements(
    companyId: string,
    version: EmergencyBrigadeVersion,
    rows: BrigadeOperationalRequirementDto[],
  ): Promise<BrigadeOperationalRequirementSnapshot[]> {
    const [trainings, items, assets] = await Promise.all([
      this.trainingRepository.find({
        where: {
          id: In(rows.map(({ trainingId }) => trainingId)),
          companyId,
          status: Not(TrainingStatus.CANCELLED),
        },
      }),
      this.ppeItemRepository.find({
        where: {
          id: In(
            rows.flatMap(({ individualPpeItemIds }) => individualPpeItemIds),
          ),
          companyId,
          isActive: true,
        },
      }),
      this.assetRepository.find({
        where: {
          id: In(rows.flatMap(({ collectiveAssetIds }) => collectiveAssetIds)),
          companyId,
        },
      }),
    ]);
    this.validateResolvedIds(rows, trainings, items, assets);
    const assetsById = new Map(assets.map((asset) => [asset.id, asset]));
    const coverageByKey = new Map(
      version.coverageRequirements.map((requirement) => [
        requirement.key,
        requirement,
      ]),
    );
    return rows.map((row) => {
      const coverage = coverageByKey.get(row.requirementKey)!;
      if (
        row.collectiveAssetIds.some(
          (assetId) =>
            assetsById.get(assetId)?.workCenterId !== coverage.workCenterId,
        )
      ) {
        throw new ValidationException([
          {
            field: 'collective_asset_ids',
            message:
              'Selecciona equipos colectivos de la misma sede de la cobertura.',
          },
        ]);
      }
      return {
        requirementKey: row.requirementKey,
        trainingId: row.trainingId,
        trainingValidityDays: row.trainingValidityDays,
        individualPpeItemIds: [...row.individualPpeItemIds],
        collectiveAssetIds: [...row.collectiveAssetIds],
      };
    });
  }

  private validateResolvedIds(
    rows: BrigadeOperationalRequirementDto[],
    trainings: SstTraining[],
    items: PpeItem[],
    assets: MaintenanceAsset[],
  ) {
    const expectedTrainings = new Set(rows.map(({ trainingId }) => trainingId));
    const expectedItems = new Set(
      rows.flatMap(({ individualPpeItemIds }) => individualPpeItemIds),
    );
    const expectedAssets = new Set(
      rows.flatMap(({ collectiveAssetIds }) => collectiveAssetIds),
    );
    if (
      trainings.length !== expectedTrainings.size ||
      items.length !== expectedItems.size ||
      assets.length !== expectedAssets.size
    ) {
      throw new ValidationException([
        {
          field: 'requirements',
          message: 'Selecciona evidencias operativas vigentes de la empresa.',
        },
      ]);
    }
  }

  private firstDate(...values: Array<string | null>) {
    return (
      values.filter((value): value is string => Boolean(value)).sort()[0] ??
      null
    );
  }

  private requirementView(requirement: BrigadeOperationalRequirementSnapshot) {
    return {
      requirement_key: requirement.requirementKey,
      training_id: requirement.trainingId,
      training_validity_days: requirement.trainingValidityDays,
      individual_ppe_item_ids: requirement.individualPpeItemIds,
      collective_asset_ids: requirement.collectiveAssetIds,
    };
  }
}
