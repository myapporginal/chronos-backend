import { BaseEntity } from '@common/utils/entities/base.entity';
import { Column, Entity, JoinColumn, ManyToMany, ManyToOne } from 'typeorm';
import {
  InvestigationCauseLevel,
  InvestigationCauseNature,
} from '../types/work-event.types';
import { InvestigationAction } from './investigation-action.entity';
import { WorkEventInvestigation } from './work-event-investigation.entity';

@Entity('investigation_causes')
export class InvestigationCause extends BaseEntity {
  @Column({ name: 'investigation_id', type: 'uuid' })
  investigationId!: string;

  @Column({ name: 'analysis_version', type: 'smallint' })
  analysisVersion!: number;

  @Column({ type: 'enum', enum: InvestigationCauseLevel })
  level!: InvestigationCauseLevel;

  @Column({ type: 'enum', enum: InvestigationCauseNature })
  nature!: InvestigationCauseNature;

  @Column({ type: 'varchar', length: 2000 })
  description!: string;

  @Column({
    name: 'evidence_note',
    type: 'varchar',
    length: 1000,
    nullable: true,
  })
  evidenceNote!: string | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @ManyToOne(
    () => WorkEventInvestigation,
    (investigation) => investigation.causes,
    {
      onDelete: 'CASCADE',
    },
  )
  @JoinColumn({ name: 'investigation_id' })
  investigation!: WorkEventInvestigation;

  @ManyToMany(() => InvestigationAction, (action) => action.causes)
  actions!: InvestigationAction[];
}
