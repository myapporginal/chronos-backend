import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import {
  InvestigationActionEffectiveness,
  InvestigationActionStatus,
} from '../types/work-event.types';
import { InvestigationAction } from './investigation-action.entity';

@Entity('investigation_action_follow_ups')
export class InvestigationActionFollowUp extends BaseEntity {
  @Column({ name: 'action_id', type: 'uuid' })
  actionId!: string;

  @Column({
    name: 'previous_status',
    type: 'enum',
    enum: InvestigationActionStatus,
  })
  previousStatus!: InvestigationActionStatus;

  @Column({ type: 'enum', enum: InvestigationActionStatus })
  status!: InvestigationActionStatus;

  @Column({ name: 'followed_on', type: 'date' })
  followedOn!: string;

  @Column({ type: 'varchar', length: 2000 })
  note!: string;

  @Column({
    type: 'enum',
    enum: InvestigationActionEffectiveness,
    nullable: true,
  })
  effectiveness!: InvestigationActionEffectiveness | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @ManyToOne(() => InvestigationAction, (action) => action.followUps, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'action_id' })
  action!: InvestigationAction;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
}
