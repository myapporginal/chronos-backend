import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { InvestigationStatus } from '../types/work-event.types';
import { WorkEventInvestigation } from './work-event-investigation.entity';

@Entity('investigation_transitions')
export class InvestigationTransition extends BaseEntity {
  @Column({ name: 'investigation_id', type: 'uuid' })
  investigationId!: string;

  @Column({ name: 'from_status', type: 'enum', enum: InvestigationStatus })
  fromStatus!: InvestigationStatus;

  @Column({ name: 'to_status', type: 'enum', enum: InvestigationStatus })
  toStatus!: InvestigationStatus;

  @Column({ type: 'smallint' })
  revision!: number;

  @Column({ type: 'text', nullable: true })
  reason!: string | null;

  @Column({ name: 'actor_id', type: 'uuid' })
  actorId!: string;

  @ManyToOne(() => WorkEventInvestigation, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'investigation_id' })
  investigation!: WorkEventInvestigation;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'actor_id' })
  actor!: User;
}
