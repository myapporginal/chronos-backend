import { BaseEntity } from '@common/utils/entities/base.entity';
import {
  Column,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
} from 'typeorm';
import {
  InvestigationActionInterventionLevel,
  InvestigationActionStatus,
} from '../types/work-event.types';
import { InvestigationCause } from './investigation-cause.entity';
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

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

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
}
