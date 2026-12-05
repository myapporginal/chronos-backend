import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { CopasstMeeting } from './copasst-meeting.entity';

@Entity('copasst_meeting_minutes')
@Unique('UQ_copasst_meeting_minute_version', ['meetingId', 'version'])
export class CopasstMeetingMinute extends BaseEntity {
  @Column({ name: 'meeting_id', type: 'uuid' })
  meetingId!: string;

  @Column({ type: 'smallint' })
  version!: number;

  @Column({ type: 'text' })
  agenda!: string;

  @Column({ type: 'text' })
  discussion!: string;

  @Column({ type: 'text' })
  decisions!: string;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @ManyToOne(() => CopasstMeeting, (meeting) => meeting.minutes, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'meeting_id' })
  meeting!: CopasstMeeting;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
}
