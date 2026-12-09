import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import type { ManagementReviewSnapshot } from '../management-review.types';
import { ManagementReview } from './management-review.entity';

@Entity('management_review_acceptances')
export class ManagementReviewAcceptance extends BaseEntity {
  @Column({ name: 'review_id', type: 'uuid' }) reviewId!: string;
  @Column({ type: 'smallint' }) version!: number;
  @Column({ name: 'accepted_by', type: 'uuid' }) acceptedBy!: string;
  @Column({ name: 'accepted_at', type: 'timestamptz' }) acceptedAt!: Date;
  @Column({ name: 'authority_type', type: 'varchar', length: 40 })
  authorityType!: 'legal_representative' | 'delegated';
  @Column({ name: 'role_snapshot', type: 'varchar', length: 180 })
  roleSnapshot!: string;
  @Column({ name: 'declaration_version', type: 'varchar', length: 80 })
  declarationVersion!: string;
  @Column({ name: 'declaration_text', type: 'text' }) declarationText!: string;
  @Column({ type: 'jsonb' }) snapshot!: ManagementReviewSnapshot;
  @Column({ name: 'snapshot_hash', type: 'char', length: 64 })
  snapshotHash!: string;

  @ManyToOne(() => ManagementReview, (review) => review.acceptances, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'review_id' })
  review!: ManagementReview;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'accepted_by' })
  acceptingUser!: User;
}
