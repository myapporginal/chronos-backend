import { BaseEntity } from '@common/utils/entities/base.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { WorkCenter } from '@modules/organization-structure/work-centers/work-center.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import {
  CoexistenceElectionMode,
  CoexistencePeriodStatus,
  CoexistenceScopeType,
} from '../coexistence.types';
import { CoexistenceCandidate } from './coexistence-candidate.entity';
import { CoexistenceAggregateReport } from './coexistence-aggregate-report.entity';
import { CoexistenceElector } from './coexistence-elector.entity';
import { CoexistenceMeeting } from './coexistence-meeting.entity';
import { CoexistenceMember } from './coexistence-member.entity';
import { CoexistenceTraining } from './coexistence-training.entity';

@Entity('coexistence_periods')
export class CoexistencePeriod extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ type: 'varchar', length: 180 })
  name!: string;

  @Column({ name: 'scope_type', type: 'enum', enum: CoexistenceScopeType })
  scopeType!: CoexistenceScopeType;

  @Column({ name: 'work_center_id', type: 'uuid', nullable: true })
  workCenterId!: string | null;

  @Column({
    name: 'election_mode',
    type: 'enum',
    enum: CoexistenceElectionMode,
  })
  electionMode!: CoexistenceElectionMode;

  @Column({ type: 'enum', enum: CoexistencePeriodStatus })
  status!: CoexistencePeriodStatus;

  @Column({ name: 'term_starts_on', type: 'date' })
  termStartsOn!: string;

  @Column({ name: 'term_ends_on', type: 'date' })
  termEndsOn!: string;

  @Column({ name: 'headcount_snapshot', type: 'integer', nullable: true })
  headcountSnapshot!: number | null;

  @Column({
    name: 'principal_seats_per_representation',
    type: 'smallint',
    nullable: true,
  })
  principalSeatsPerRepresentation!: number | null;

  @Column({
    name: 'substitute_seats_per_representation',
    type: 'smallint',
    nullable: true,
  })
  substituteSeatsPerRepresentation!: number | null;

  @Column({
    name: 'manual_composition_acknowledged_at',
    type: 'timestamptz',
    nullable: true,
  })
  manualCompositionAcknowledgedAt!: Date | null;

  @Column({
    name: 'manual_composition_acknowledged_by',
    type: 'uuid',
    nullable: true,
  })
  manualCompositionAcknowledgedBy!: string | null;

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

  @Column({ name: 'president_member_id', type: 'uuid', nullable: true })
  presidentMemberId!: string | null;

  @Column({ name: 'secretary_member_id', type: 'uuid', nullable: true })
  secretaryMemberId!: string | null;

  @Column({ name: 'regulation_adopted_on', type: 'date', nullable: true })
  regulationAdoptedOn!: string | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(() => WorkCenter, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'work_center_id' })
  workCenter!: WorkCenter | null;

  @OneToMany(() => CoexistenceElector, (elector) => elector.period)
  electors!: CoexistenceElector[];

  @OneToMany(() => CoexistenceCandidate, (candidate) => candidate.period)
  candidates!: CoexistenceCandidate[];

  @OneToMany(() => CoexistenceMember, (member) => member.period)
  members!: CoexistenceMember[];

  @OneToMany(() => CoexistenceMeeting, (meeting) => meeting.period)
  meetings!: CoexistenceMeeting[];

  @OneToMany(() => CoexistenceTraining, (training) => training.period)
  trainings!: CoexistenceTraining[];

  @OneToMany(() => CoexistenceAggregateReport, (report) => report.period)
  reports!: CoexistenceAggregateReport[];
}
