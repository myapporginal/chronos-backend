import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { ManagementReviewTopicStatus } from '../management-review.types';
import { ManagementReview } from './management-review.entity';

@Entity('management_review_topics')
@Unique('UQ_management_review_topic', ['reviewId', 'topicKey'])
export class ManagementReviewTopic extends BaseEntity {
  @Column({ name: 'review_id', type: 'uuid' }) reviewId!: string;
  @Column({ name: 'topic_key', type: 'varchar', length: 80 }) topicKey!: string;
  @Column({ type: 'enum', enum: ManagementReviewTopicStatus })
  status!: ManagementReviewTopicStatus;
  @Column({ type: 'text' }) conclusion!: string;
  @Column({
    name: 'source_references',
    type: 'jsonb',
    default: () => "'[]'::jsonb",
  })
  sourceReferences!: string[];
  @Column({ name: 'updated_by', type: 'uuid' }) updatedBy!: string;

  @ManyToOne(() => ManagementReview, (review) => review.topics, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'review_id' })
  review!: ManagementReview;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'updated_by' })
  updater!: User;
}
