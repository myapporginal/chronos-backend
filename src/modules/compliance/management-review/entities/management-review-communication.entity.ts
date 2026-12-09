import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { EvidenceDocument } from '@modules/evidence/entities/evidence-document.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { ManagementReview } from './management-review.entity';

@Entity('management_review_communications')
export class ManagementReviewCommunication extends BaseEntity {
  @Column({ name: 'review_id', type: 'uuid' }) reviewId!: string;
  @Column({ name: 'communicated_on', type: 'date' }) communicatedOn!: string;
  @Column({ type: 'varchar', length: 180 }) medium!: string;
  @Column({ name: 'covers_committee', type: 'boolean' })
  coversCommittee!: boolean;
  @Column({ name: 'covers_sst_responsible', type: 'boolean' })
  coversSstResponsible!: boolean;
  @Column({ name: 'evidence_document_id', type: 'uuid' })
  evidenceDocumentId!: string;
  @Column({ name: 'recorded_by', type: 'uuid' }) recordedBy!: string;

  @ManyToOne(() => ManagementReview, (review) => review.communications, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'review_id' })
  review!: ManagementReview;
  @ManyToOne(() => EvidenceDocument, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'evidence_document_id' })
  evidenceDocument!: EvidenceDocument;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'recorded_by' })
  recorder!: User;
}
