import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  Unique,
} from 'typeorm';
import {
  CopasstMeetingStatus,
  CopasstMeetingType,
  CopasstQuorumRule,
} from '../copasst.types';
import { CopasstCommitment } from './copasst-commitment.entity';
import { CopasstMeetingMinute } from './copasst-meeting-minute.entity';
import { CopasstPeriod } from './copasst-period.entity';

export interface CopasstMeetingAttendee {
  memberId: string;
  replacesMemberId: string | null;
}

@Entity('copasst_meetings')
@Unique('UQ_copasst_meeting_period_scheduled', ['periodId', 'scheduledAt'])
export class CopasstMeeting extends BaseEntity {
  @Column({ name: 'period_id', type: 'uuid' })
  periodId!: string;

  @Column({ type: 'enum', enum: CopasstMeetingType })
  type!: CopasstMeetingType;

  @Column({ name: 'scheduled_at', type: 'timestamptz' })
  scheduledAt!: Date;

  @Column({ type: 'varchar', length: 180 })
  location!: string;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  reason!: string | null;

  @Column({ type: 'enum', enum: CopasstMeetingStatus })
  status!: CopasstMeetingStatus;

  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  attendees!: CopasstMeetingAttendee[];

  @Column({
    name: 'quorum_rule',
    type: 'enum',
    enum: CopasstQuorumRule,
    nullable: true,
  })
  quorumRule!: CopasstQuorumRule | null;

  @Column({ name: 'quorum_checked_at', type: 'timestamptz', nullable: true })
  quorumCheckedAt!: Date | null;

  @Column({ name: 'held_at', type: 'timestamptz', nullable: true })
  heldAt!: Date | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @ManyToOne(() => CopasstPeriod, (period) => period.meetings, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'period_id' })
  period!: CopasstPeriod;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;

  @OneToMany(() => CopasstMeetingMinute, (minute) => minute.meeting)
  minutes!: CopasstMeetingMinute[];

  @OneToMany(() => CopasstCommitment, (commitment) => commitment.meeting)
  commitments!: CopasstCommitment[];
}
