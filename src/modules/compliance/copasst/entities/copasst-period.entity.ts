import { BaseEntity } from '@common/utils/entities/base.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import {
  CopasstElectionMode,
  CopasstPeriodStatus,
  CopasstScopeType,
} from '../copasst.types';
import { CopasstCandidate } from './copasst-candidate.entity';
import { CopasstElector } from './copasst-elector.entity';
import { CopasstMember } from './copasst-member.entity';
import { CopasstMeeting } from './copasst-meeting.entity';
import { CopasstReport } from './copasst-report.entity';
import { CopasstTraining } from './copasst-training.entity';

@Entity('copasst_periods')
export class CopasstPeriod extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ type: 'varchar', length: 180 })
  name!: string;

  @Column({ name: 'scope_type', type: 'enum', enum: CopasstScopeType })
  scopeType!: CopasstScopeType;

  @Column({
    name: 'scope_work_center_ids',
    type: 'uuid',
    array: true,
    default: '{}',
  })
  scopeWorkCenterIds!: string[];

  @Column({ name: 'election_mode', type: 'enum', enum: CopasstElectionMode })
  electionMode!: CopasstElectionMode;

  @Column({
    type: 'enum',
    enum: CopasstPeriodStatus,
    default: CopasstPeriodStatus.DRAFT,
  })
  status!: CopasstPeriodStatus;

  @Column({ name: 'term_starts_on', type: 'date' })
  termStartsOn!: string;

  @Column({ name: 'term_ends_on', type: 'date' })
  termEndsOn!: string;

  @Column({ name: 'headcount_snapshot', type: 'integer', nullable: true })
  headcountSnapshot!: number | null;

  @Column({
    name: 'seats_per_representation',
    type: 'smallint',
    nullable: true,
  })
  seatsPerRepresentation!: number | null;

  @Column({ name: 'call_opens_at', type: 'timestamptz', nullable: true })
  callOpensAt!: Date | null;

  @Column({ name: 'call_closes_at', type: 'timestamptz', nullable: true })
  callClosesAt!: Date | null;

  @Column({ name: 'voting_opens_at', type: 'timestamptz', nullable: true })
  votingOpensAt!: Date | null;

  @Column({ name: 'voting_closes_at', type: 'timestamptz', nullable: true })
  votingClosesAt!: Date | null;

  @Column({ name: 'scrutiny_recorded_at', type: 'timestamptz', nullable: true })
  scrutinyRecordedAt!: Date | null;

  @Column({ name: 'formed_at', type: 'timestamptz', nullable: true })
  formedAt!: Date | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @OneToMany(() => CopasstElector, (elector) => elector.period)
  electors!: CopasstElector[];

  @OneToMany(() => CopasstCandidate, (candidate) => candidate.period)
  candidates!: CopasstCandidate[];

  @OneToMany(() => CopasstMember, (member) => member.period)
  members!: CopasstMember[];

  @OneToMany(() => CopasstMeeting, (meeting) => meeting.period)
  meetings!: CopasstMeeting[];

  @OneToMany(() => CopasstTraining, (training) => training.period)
  trainings!: CopasstTraining[];

  @OneToMany(() => CopasstReport, (report) => report.period)
  reports!: CopasstReport[];
}
