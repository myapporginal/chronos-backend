import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  Unique,
} from 'typeorm';
import { InvestigationReviewStatus } from '../types/work-event.types';
import { InvestigationAcceptance } from './investigation-acceptance.entity';
import { WorkEventInvestigation } from './work-event-investigation.entity';

export interface InvestigationSnapshot {
  schema_version: 'investigation-closure-v1';
  investigation: {
    id: string;
    revision: number;
    team_version: number;
    analysis_version: number;
  };
  event: Record<string, unknown>;
  participants: Record<string, unknown>[];
  analysis: Record<string, unknown>;
}

@Entity('investigation_reviews')
@Unique('UQ_investigation_reviews_sequence', ['investigationId', 'sequence'])
export class InvestigationReview extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ name: 'investigation_id', type: 'uuid' })
  investigationId!: string;

  @Column({ type: 'smallint' })
  sequence!: number;

  @Column({ type: 'enum', enum: InvestigationReviewStatus })
  status!: InvestigationReviewStatus;

  @Column({ name: 'team_version', type: 'smallint' })
  teamVersion!: number;

  @Column({ name: 'analysis_version', type: 'smallint' })
  analysisVersion!: number;

  @Column({ type: 'jsonb' })
  snapshot!: InvestigationSnapshot;

  @Column({ name: 'snapshot_hash', length: 64 })
  snapshotHash!: string;

  @Column({ name: 'submitted_by', type: 'uuid' })
  submittedBy!: string;

  @Column({ name: 'submitted_at', type: 'timestamptz' })
  submittedAt!: Date;

  @Column({ name: 'reviewed_by', type: 'uuid', nullable: true })
  reviewedBy!: string | null;

  @Column({ name: 'reviewed_at', type: 'timestamptz', nullable: true })
  reviewedAt!: Date | null;

  @Column({ name: 'review_notes', type: 'text', nullable: true })
  reviewNotes!: string | null;

  @Column({ name: 'closed_by', type: 'uuid', nullable: true })
  closedBy!: string | null;

  @Column({ name: 'closed_at', type: 'timestamptz', nullable: true })
  closedAt!: Date | null;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(
    () => WorkEventInvestigation,
    (investigation) => investigation.reviews,
    { onDelete: 'CASCADE' },
  )
  @JoinColumn({ name: 'investigation_id' })
  investigation!: WorkEventInvestigation;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'submitted_by' })
  submitter!: User;

  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'reviewed_by' })
  reviewer!: User | null;

  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'closed_by' })
  closer!: User | null;

  @OneToMany(() => InvestigationAcceptance, (acceptance) => acceptance.review)
  acceptances!: InvestigationAcceptance[];
}
