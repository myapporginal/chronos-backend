import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { CoexistenceMinuteCategory } from '../coexistence.types';
import { CoexistenceMeeting } from './coexistence-meeting.entity';

@Entity('coexistence_meeting_minutes')
@Unique('UQ_coexistence_meeting_minute_version', ['meetingId', 'version'])
export class CoexistenceMeetingMinute extends BaseEntity {
  @Column({ name: 'meeting_id', type: 'uuid' })
  meetingId!: string;

  @Column({ type: 'smallint' })
  version!: number;

  @Column({ type: 'varchar', array: true })
  categories!: CoexistenceMinuteCategory[];

  @Column({ name: 'administrative_decisions', type: 'text', nullable: true })
  administrativeDecisions!: string | null;

  @Column({
    name: 'institutional_recommendations',
    type: 'text',
    nullable: true,
  })
  institutionalRecommendations!: string | null;

  @Column({ name: 'privacy_attested', type: 'boolean' })
  privacyAttested!: boolean;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @ManyToOne(() => CoexistenceMeeting, (meeting) => meeting.minutes, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'meeting_id' })
  meeting!: CoexistenceMeeting;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
}
