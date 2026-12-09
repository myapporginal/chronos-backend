import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { AnnualPlanActivity } from '@modules/compliance/annual-plan/entities/annual-plan-activity.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { ManagementReviewDecisionType } from '../management-review.types';
import { ManagementReview } from './management-review.entity';

@Entity('management_review_decisions')
export class ManagementReviewDecision extends BaseEntity {
  @Column({ name: 'review_id', type: 'uuid' }) reviewId!: string;
  @Column({ type: 'enum', enum: ManagementReviewDecisionType })
  type!: ManagementReviewDecisionType;
  @Column({ type: 'varchar', length: 180 }) title!: string;
  @Column({ type: 'text' }) description!: string;
  @Column({ name: 'responsible_name', type: 'varchar', length: 180 })
  responsibleName!: string;
  @Column({ name: 'target_date', type: 'date' }) targetDate!: string;
  @Column({ type: 'text' }) resources!: string;
  @Column({ name: 'annual_plan_activity_id', type: 'uuid', nullable: true })
  annualPlanActivityId!: string | null;
  @Column({ name: 'created_by', type: 'uuid' }) createdBy!: string;
  @Column({ name: 'updated_by', type: 'uuid' }) updatedBy!: string;

  @ManyToOne(() => ManagementReview, (review) => review.decisions, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'review_id' })
  review!: ManagementReview;
  @ManyToOne(() => AnnualPlanActivity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'annual_plan_activity_id' })
  annualPlanActivity!: AnnualPlanActivity | null;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'updated_by' })
  updater!: User;
}
