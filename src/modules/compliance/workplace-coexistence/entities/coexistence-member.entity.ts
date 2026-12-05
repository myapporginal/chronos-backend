import { BaseEntity } from '@common/utils/entities/base.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import {
  CoexistenceRepresentation,
  CoexistenceSeatType,
} from '../coexistence.types';
import { CoexistencePeriod } from './coexistence-period.entity';

@Entity('coexistence_members')
@Unique('UQ_coexistence_member_employee', ['periodId', 'employeeId'])
@Unique('UQ_coexistence_member_seat', [
  'periodId',
  'representation',
  'seatType',
  'seatOrder',
])
export class CoexistenceMember extends BaseEntity {
  @Column({ name: 'period_id', type: 'uuid' })
  periodId!: string;

  @Column({ name: 'employee_id', type: 'uuid' })
  employeeId!: string;

  @Column({ name: 'full_name_snapshot', type: 'varchar', length: 180 })
  fullNameSnapshot!: string;

  @Column({ type: 'enum', enum: CoexistenceRepresentation })
  representation!: CoexistenceRepresentation;

  @Column({ name: 'seat_type', type: 'enum', enum: CoexistenceSeatType })
  seatType!: CoexistenceSeatType;

  @Column({ name: 'seat_order', type: 'smallint' })
  seatOrder!: number;

  @Column({ name: 'eligibility_confirmed_at', type: 'timestamptz' })
  eligibilityConfirmedAt!: Date;

  @Column({ name: 'eligibility_confirmed_by', type: 'uuid' })
  eligibilityConfirmedBy!: string;

  @ManyToOne(() => CoexistencePeriod, (period) => period.members, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'period_id' })
  period!: CoexistencePeriod;

  @ManyToOne(() => Employee, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'employee_id' })
  employee!: Employee;
}
