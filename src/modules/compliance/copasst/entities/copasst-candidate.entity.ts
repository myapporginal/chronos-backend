import { BaseEntity } from '@common/utils/entities/base.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { CopasstBallot } from './copasst-ballot.entity';
import { CopasstPeriod } from './copasst-period.entity';

@Entity('copasst_candidates')
export class CopasstCandidate extends BaseEntity {
  @Column({ name: 'period_id', type: 'uuid' })
  periodId!: string;

  @Column({ name: 'employee_id', type: 'uuid' })
  employeeId!: string;

  @Column({ name: 'full_name_snapshot', type: 'varchar', length: 180 })
  fullNameSnapshot!: string;

  @Column({ name: 'work_center_id_snapshot', type: 'uuid' })
  workCenterIdSnapshot!: string;

  @Column({ name: 'external_vote_count', type: 'integer', nullable: true })
  externalVoteCount!: number | null;

  @ManyToOne(() => CopasstPeriod, (period) => period.candidates, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'period_id' })
  period!: CopasstPeriod;

  @ManyToOne(() => Employee, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'employee_id' })
  employee!: Employee;

  @OneToMany(() => CopasstBallot, (ballot) => ballot.candidate)
  ballots!: CopasstBallot[];
}
