import { BaseEntity } from '@common/utils/entities/base.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  Unique,
} from 'typeorm';
import { CoexistenceBallot } from './coexistence-ballot.entity';
import { CoexistencePeriod } from './coexistence-period.entity';

@Entity('coexistence_candidates')
@Unique('UQ_coexistence_candidate_period_employee', ['periodId', 'employeeId'])
export class CoexistenceCandidate extends BaseEntity {
  @Column({ name: 'period_id', type: 'uuid' })
  periodId!: string;

  @Column({ name: 'employee_id', type: 'uuid' })
  employeeId!: string;

  @Column({ name: 'full_name_snapshot', type: 'varchar', length: 180 })
  fullNameSnapshot!: string;

  @Column({ name: 'work_center_id_snapshot', type: 'uuid' })
  workCenterIdSnapshot!: string;

  @Column({ name: 'eligibility_confirmed_at', type: 'timestamptz' })
  eligibilityConfirmedAt!: Date;

  @Column({ name: 'eligibility_confirmed_by', type: 'uuid' })
  eligibilityConfirmedBy!: string;

  @Column({ name: 'external_vote_count', type: 'integer', nullable: true })
  externalVoteCount!: number | null;

  @ManyToOne(() => CoexistencePeriod, (period) => period.candidates, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'period_id' })
  period!: CoexistencePeriod;

  @ManyToOne(() => Employee, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'employee_id' })
  employee!: Employee;

  @OneToMany(() => CoexistenceBallot, (ballot) => ballot.candidate)
  ballots!: CoexistenceBallot[];
}
