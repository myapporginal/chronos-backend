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
import { ManagementReviewStatus } from '../management-review.types';
import { ManagementReviewAcceptance } from './management-review-acceptance.entity';
import { ManagementReviewCommunication } from './management-review-communication.entity';
import { ManagementReviewDecision } from './management-review-decision.entity';
import { ManagementReviewTopic } from './management-review-topic.entity';

export interface ManagementReviewParticipant {
  name: string;
  role: string;
}

@Entity('management_reviews')
@Unique('UQ_management_review_company_year', ['companyId', 'year'])
export class ManagementReview extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ type: 'smallint' }) year!: number;
  @Column({ name: 'review_date', type: 'date' }) reviewDate!: string;
  @Column({ name: 'current_version', type: 'smallint', default: 1 })
  currentVersion!: number;
  @Column({
    type: 'enum',
    enum: ManagementReviewStatus,
    default: ManagementReviewStatus.DRAFT,
  })
  status!: ManagementReviewStatus;
  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  participants!: ManagementReviewParticipant[];
  @Column({ name: 'created_by', type: 'uuid' }) createdBy!: string;
  @Column({ name: 'updated_by', type: 'uuid' }) updatedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'updated_by' })
  updater!: User;
  @OneToMany(() => ManagementReviewTopic, (topic) => topic.review)
  topics!: ManagementReviewTopic[];
  @OneToMany(() => ManagementReviewDecision, (decision) => decision.review)
  decisions!: ManagementReviewDecision[];
  @OneToMany(
    () => ManagementReviewAcceptance,
    (acceptance) => acceptance.review,
  )
  acceptances!: ManagementReviewAcceptance[];
  @OneToMany(
    () => ManagementReviewCommunication,
    (communication) => communication.review,
  )
  communications!: ManagementReviewCommunication[];
}
