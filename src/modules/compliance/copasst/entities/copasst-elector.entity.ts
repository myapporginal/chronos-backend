import { BaseEntity } from '@common/utils/entities/base.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { CopasstPeriod } from './copasst-period.entity';

@Entity('copasst_electors')
export class CopasstElector extends BaseEntity {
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

  @ManyToOne(() => CopasstPeriod, (period) => period.electors, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'period_id' })
  period!: CopasstPeriod;

  @ManyToOne(() => Employee, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'employee_id' })
  employee!: Employee;
}
