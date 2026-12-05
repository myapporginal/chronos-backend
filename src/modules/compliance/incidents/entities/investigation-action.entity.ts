import { BaseEntity } from '@common/utils/entities/base.entity';
import {
  Column,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import {
  InvestigationActionInterventionLevel,
  InvestigationActionEffectiveness,
  InvestigationActionStatus,
} from '../types/work-event.types';
import { ControlMeasure } from '@modules/risk-management/control-measures/control-measure.entity';
import { AnnualPlanActivity } from '../../annual-plan/entities/annual-plan-activity.entity';
import { EvidenceVersionView } from '@modules/evidence/types/evidence.types';
import { InvestigationCause } from './investigation-cause.entity';
import { InvestigationActionFollowUp } from './investigation-action-follow-up.entity';
import { WorkEventInvestigation } from './work-event-investigation.entity';

@Entity('investigation_actions')
export class InvestigationAction extends BaseEntity {
  @Column({ name: 'investigation_id', type: 'uuid' })
  investigationId!: string;

  @Column({ name: 'analysis_version', type: 'smallint' })
  analysisVersion!: number;

  @Column({ type: 'varchar', length: 2000 })
  description!: string;

  @Column({
    name: 'intervention_level',
    type: 'enum',
    enum: InvestigationActionInterventionLevel,
  })
  interventionLevel!: InvestigationActionInterventionLevel;

  @Column({ name: 'responsible_name', type: 'varchar', length: 180 })
  responsibleName!: string;

  @Column({ name: 'due_on', type: 'date' })
  dueOn!: string;

  @Column({ type: 'enum', enum: InvestigationActionStatus })
  status!: InvestigationActionStatus;

  @Column({ name: 'completed_on', type: 'date', nullable: true })
  completedOn!: string | null;

  @Column({
    type: 'enum',
    enum: InvestigationActionEffectiveness,
    nullable: true,
  })
  effectiveness!: InvestigationActionEffectiveness | null;

  @Column({ name: 'last_followed_on', type: 'date', nullable: true })
  lastFollowedOn!: string | null;

  @Column({ name: 'control_measure_id', type: 'uuid', nullable: true })
  controlMeasureId!: string | null;

  @Column({ name: 'annual_plan_activity_id', type: 'uuid', nullable: true })
  annualPlanActivityId!: string | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @Column({ name: 'updated_by', type: 'uuid' })
  updatedBy!: string;

  @ManyToOne(
    () => WorkEventInvestigation,
    (investigation) => investigation.actions,
    {
      onDelete: 'CASCADE',
    },
  )
  @JoinColumn({ name: 'investigation_id' })
  investigation!: WorkEventInvestigation;

  @ManyToMany(() => InvestigationCause, (cause) => cause.actions)
  @JoinTable({
    name: 'investigation_action_causes',
    joinColumn: { name: 'action_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'cause_id', referencedColumnName: 'id' },
  })
  causes!: InvestigationCause[];

  @OneToMany(() => InvestigationActionFollowUp, (followUp) => followUp.action)
  followUps!: InvestigationActionFollowUp[];

  @ManyToOne(() => ControlMeasure, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'control_measure_id' })
  controlMeasure!: ControlMeasure | null;

  @ManyToOne(() => AnnualPlanActivity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'annual_plan_activity_id' })
  annualPlanActivity!: AnnualPlanActivity | null;

  evidence!: EvidenceVersionView[];
}
