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
  CoexistenceMeetingStatus,
  CoexistenceMeetingType,
} from '../coexistence.types';
import { CoexistenceCommitment } from './coexistence-commitment.entity';
import { CoexistenceMeetingMinute } from './coexistence-meeting-minute.entity';
import { CoexistencePeriod } from './coexistence-period.entity';

export interface CoexistenceMeetingAttendee {
  memberId: string;
  replacesMemberId: string | null;
}

@Entity('coexistence_meetings')
@Unique('UQ_coexistence_meeting_period_scheduled', ['periodId', 'scheduledAt'])
export class CoexistenceMeeting extends BaseEntity {
  @Column({ name: 'period_id', type: 'uuid' })
  periodId!: string;

  @Column({ type: 'enum', enum: CoexistenceMeetingType })
  type!: CoexistenceMeetingType;

  @Column({ name: 'scheduled_at', type: 'timestamptz' })
  scheduledAt!: Date;

  @Column({ type: 'varchar', length: 180 })
  location!: string;

  @Column({
    name: 'confidential_activation',
    type: 'boolean',
    default: false,
  })
  confidentialActivation!: boolean;

  @Column({ type: 'enum', enum: CoexistenceMeetingStatus })
  status!: CoexistenceMeetingStatus;

  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  attendees!: CoexistenceMeetingAttendee[];

  @Column({ name: 'quorum_required', type: 'smallint', nullable: true })
  quorumRequired!: number | null;

  @Column({ name: 'quorum_present', type: 'smallint', nullable: true })
  quorumPresent!: number | null;

  @Column({ name: 'quorum_met', type: 'boolean', nullable: true })
  quorumMet!: boolean | null;

  @Column({ name: 'quorum_checked_at', type: 'timestamptz', nullable: true })
  quorumCheckedAt!: Date | null;

  @Column({ name: 'held_at', type: 'timestamptz', nullable: true })
  heldAt!: Date | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @ManyToOne(() => CoexistencePeriod, (period) => period.meetings, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'period_id' })
  period!: CoexistencePeriod;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;

  @OneToMany(() => CoexistenceMeetingMinute, (minute) => minute.meeting)
  minutes!: CoexistenceMeetingMinute[];

  @OneToMany(() => CoexistenceCommitment, (commitment) => commitment.meeting)
  commitments!: CoexistenceCommitment[];
}
