import { BaseEntity } from '@common/utils/entities/base.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  Unique,
} from 'typeorm';
import { InvestigationStatus } from '../types/work-event.types';
import { InvestigationAction } from './investigation-action.entity';
import { InvestigationCause } from './investigation-cause.entity';
import { InvestigationTeamParticipant } from './investigation-team-participant.entity';
import { InvestigationReview } from './investigation-review.entity';
import { WorkEvent } from './work-event.entity';

@Entity('work_event_investigations')
@Unique('UQ_work_event_investigations_event', ['eventId'])
export class WorkEventInvestigation extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ name: 'event_id', type: 'uuid' })
  eventId!: string;

  @Column({
    type: 'enum',
    enum: InvestigationStatus,
    default: InvestigationStatus.DRAFT,
  })
  status!: InvestigationStatus;

  @Column({ name: 'team_version', type: 'smallint', default: 0 })
  teamVersion!: number;

  @Column({ name: 'analysis_version', type: 'smallint', default: 0 })
  analysisVersion!: number;

  @Column({ type: 'smallint', default: 1 })
  revision!: number;

  @Column({ name: 'factual_narrative', type: 'text', nullable: true })
  factualNarrative!: string | null;

  @Column({
    name: 'analysis_method',
    type: 'varchar',
    length: 120,
    nullable: true,
  })
  analysisMethod!: string | null;

  @Column({ type: 'text', nullable: true })
  conclusions!: string | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @Column({ name: 'updated_by', type: 'uuid' })
  updatedBy!: string;

  @Column({ name: 'closed_at', type: 'timestamptz', nullable: true })
  closedAt!: Date | null;

  @Column({ name: 'closed_by', type: 'uuid', nullable: true })
  closedBy!: string | null;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @OneToOne(() => WorkEvent, (event) => event.investigation, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'event_id' })
  event!: WorkEvent;

  @OneToMany(
    () => InvestigationTeamParticipant,
    (participant) => participant.investigation,
  )
  participants!: InvestigationTeamParticipant[];

  @OneToMany(() => InvestigationCause, (cause) => cause.investigation)
  causes!: InvestigationCause[];

  @OneToMany(() => InvestigationAction, (action) => action.investigation)
  actions!: InvestigationAction[];

  @OneToMany(() => InvestigationReview, (review) => review.investigation)
  reviews!: InvestigationReview[];
}
