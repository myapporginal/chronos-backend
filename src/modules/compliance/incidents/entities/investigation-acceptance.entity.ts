import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { InvestigationAcceptanceKind } from '../types/work-event.types';
import { InvestigationReview } from './investigation-review.entity';
import { InvestigationTeamParticipant } from './investigation-team-participant.entity';

@Entity('investigation_acceptances')
export class InvestigationAcceptance extends BaseEntity {
  @Column({ name: 'review_id', type: 'uuid' })
  reviewId!: string;

  @Column({ name: 'participant_id', type: 'uuid', nullable: true })
  participantId!: string | null;

  @Column({ type: 'enum', enum: InvestigationAcceptanceKind })
  kind!: InvestigationAcceptanceKind;

  @Column({ name: 'full_name', length: 180 })
  fullName!: string;

  @Column({ name: 'role_title', length: 180 })
  roleTitle!: string;

  @Column({
    name: 'delegation_reference',
    type: 'varchar',
    length: 250,
    nullable: true,
  })
  delegationReference!: string | null;

  @Column({ name: 'accepted_by', type: 'uuid', nullable: true })
  acceptedBy!: string | null;

  @Column({ name: 'accepted_at', type: 'timestamptz', nullable: true })
  acceptedAt!: Date | null;

  @Column({ name: 'declaration_version', length: 50 })
  declarationVersion!: string;

  @Column({ name: 'declaration_text', type: 'text' })
  declarationText!: string;

  @Column({
    name: 'token_hash',
    type: 'varchar',
    length: 64,
    nullable: true,
    unique: true,
  })
  tokenHash!: string | null;

  @Column({ name: 'token_expires_at', type: 'timestamptz', nullable: true })
  tokenExpiresAt!: Date | null;

  @Column({ name: 'token_used_at', type: 'timestamptz', nullable: true })
  tokenUsedAt!: Date | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @ManyToOne(() => InvestigationReview, (review) => review.acceptances, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'review_id' })
  review!: InvestigationReview;

  @ManyToOne(() => InvestigationTeamParticipant, {
    onDelete: 'RESTRICT',
    nullable: true,
  })
  @JoinColumn({ name: 'participant_id' })
  participant!: InvestigationTeamParticipant | null;

  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'accepted_by' })
  acceptingUser!: User | null;
}
