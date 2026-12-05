import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Unique,
} from 'typeorm';
import { CoexistenceCandidate } from './coexistence-candidate.entity';
import { CoexistencePeriod } from './coexistence-period.entity';

@Entity('coexistence_ballots')
@Unique('UQ_coexistence_ballot_choice', ['ballotKey', 'candidateId'])
export class CoexistenceBallot {
  @PrimaryColumn({ type: 'uuid' })
  id!: string;

  @Column({ name: 'period_id', type: 'uuid' })
  periodId!: string;

  @Column({ name: 'candidate_id', type: 'uuid' })
  candidateId!: string;

  @Column({ name: 'ballot_key', type: 'uuid' })
  ballotKey!: string;

  @ManyToOne(() => CoexistencePeriod, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'period_id' })
  period!: CoexistencePeriod;

  @ManyToOne(() => CoexistenceCandidate, (candidate) => candidate.ballots, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'candidate_id' })
  candidate!: CoexistenceCandidate;
}
