import { BaseEntity } from '@common/utils/entities/base.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { CopasstCandidate } from './copasst-candidate.entity';
import { CopasstPeriod } from './copasst-period.entity';

@Entity('copasst_ballots')
export class CopasstBallot extends BaseEntity {
  @Column({ name: 'period_id', type: 'uuid' })
  periodId!: string;

  @Column({ name: 'candidate_id', type: 'uuid' })
  candidateId!: string;

  @Column({ name: 'ballot_key', type: 'uuid' })
  ballotKey!: string;

  @Column({ name: 'cast_at', type: 'timestamptz' })
  castAt!: Date;

  @ManyToOne(() => CopasstPeriod, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'period_id' })
  period!: CopasstPeriod;

  @ManyToOne(() => CopasstCandidate, (candidate) => candidate.ballots, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'candidate_id' })
  candidate!: CopasstCandidate;
}
