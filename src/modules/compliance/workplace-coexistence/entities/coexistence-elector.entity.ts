import { BaseEntity } from '@common/utils/entities/base.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { CoexistencePeriod } from './coexistence-period.entity';

@Entity('coexistence_electors')
@Unique('UQ_coexistence_elector_period_employee', ['periodId', 'employeeId'])
export class CoexistenceElector extends BaseEntity {
  @Column({ name: 'period_id', type: 'uuid' })
  periodId!: string;

  @Column({ name: 'employee_id', type: 'uuid' })
  employeeId!: string;

  @Column({ name: 'full_name_snapshot', type: 'varchar', length: 180 })
  fullNameSnapshot!: string;

  @Column({ name: 'work_center_id_snapshot', type: 'uuid' })
  workCenterIdSnapshot!: string;

  @Column({
    name: 'token_hash',
    type: 'varchar',
    length: 64,
    nullable: true,
    unique: true,
  })
  tokenHash!: string | null;

  @Column({ name: 'token_expires_at', type: 'timestamptz', nullable: true })
  tokenExpiresAt!: Date | null;

  @Column({ name: 'voted_at', type: 'timestamptz', nullable: true })
  votedAt!: Date | null;

  @ManyToOne(() => CoexistencePeriod, (period) => period.electors, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'period_id' })
  period!: CoexistencePeriod;

  @ManyToOne(() => Employee, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'employee_id' })
  employee!: Employee;
}
