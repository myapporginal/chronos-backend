import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { CopasstCommitmentStatus } from '../copasst.types';
import { CopasstMeeting } from './copasst-meeting.entity';

export interface CopasstCommitmentFollowUp {
  followedOn: string;
  status: CopasstCommitmentStatus;
  note: string;
  createdBy: string;
  createdAt: string;
}

@Entity('copasst_commitments')
export class CopasstCommitment extends BaseEntity {
  @Column({ name: 'meeting_id', type: 'uuid' })
  meetingId!: string;

  @Column({ type: 'varchar', length: 1000 })
  description!: string;

  @Column({ name: 'responsible_name', type: 'varchar', length: 180 })
  responsibleName!: string;

  @Column({ name: 'due_on', type: 'date' })
  dueOn!: string;

  @Column({ type: 'enum', enum: CopasstCommitmentStatus })
  status!: CopasstCommitmentStatus;

  @Column({ name: 'last_followed_on', type: 'date', nullable: true })
  lastFollowedOn!: string | null;

  @Column({ name: 'follow_ups', type: 'jsonb', default: () => "'[]'::jsonb" })
  followUps!: CopasstCommitmentFollowUp[];

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @ManyToOne(() => CopasstMeeting, (meeting) => meeting.commitments, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'meeting_id' })
  meeting!: CopasstMeeting;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
}
