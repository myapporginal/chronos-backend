import { BaseEntity } from '@common/utils/entities/base.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { CopasstRepresentation, CopasstSeatType } from '../copasst.types';
import { CopasstPeriod } from './copasst-period.entity';

@Entity('copasst_members')
export class CopasstMember extends BaseEntity {
  @Column({ name: 'period_id', type: 'uuid' })
  periodId!: string;

  @Column({ name: 'employee_id', type: 'uuid' })
  employeeId!: string;

  @Column({ name: 'full_name_snapshot', type: 'varchar', length: 180 })
  fullNameSnapshot!: string;

  @Column({ type: 'enum', enum: CopasstRepresentation })
  representation!: CopasstRepresentation;

  @Column({ name: 'seat_type', type: 'enum', enum: CopasstSeatType })
  seatType!: CopasstSeatType;

  @Column({ name: 'seat_order', type: 'smallint' })
  seatOrder!: number;

  @ManyToOne(() => CopasstPeriod, (period) => period.members, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'period_id' })
  period!: CopasstPeriod;

  @ManyToOne(() => Employee, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'employee_id' })
  employee!: Employee;
}
