import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { CoexistenceCommitmentStatus } from '../coexistence.types';
import { CoexistenceMeeting } from './coexistence-meeting.entity';

export interface CoexistenceCommitmentFollowUp {
  followedOn: string;
  status: CoexistenceCommitmentStatus;
  note: string;
  createdBy: string;
  createdAt: string;
}

@Entity('coexistence_commitments')
export class CoexistenceCommitment extends BaseEntity {
  @Column({ name: 'meeting_id', type: 'uuid' })
  meetingId!: string;

  @Column({ type: 'varchar', length: 1000 })
  description!: string;

  @Column({ name: 'responsible_area', type: 'varchar', length: 180 })
  responsibleArea!: string;

  @Column({ name: 'due_on', type: 'date' })
  dueOn!: string;

  @Column({ type: 'enum', enum: CoexistenceCommitmentStatus })
  status!: CoexistenceCommitmentStatus;

  @Column({ name: 'last_followed_on', type: 'date', nullable: true })
  lastFollowedOn!: string | null;

  @Column({ name: 'follow_ups', type: 'jsonb', default: () => "'[]'::jsonb" })
  followUps!: CoexistenceCommitmentFollowUp[];

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @ManyToOne(() => CoexistenceMeeting, (meeting) => meeting.commitments, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'meeting_id' })
  meeting!: CoexistenceMeeting;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
}
