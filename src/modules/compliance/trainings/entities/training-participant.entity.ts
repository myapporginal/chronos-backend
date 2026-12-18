import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import {
  AttendanceMethod,
  TrainingEvaluationResult,
} from '../types/training.types';
import { SstTraining } from './sst-training.entity';

@Entity('sst_training_participants')
export class TrainingParticipant extends BaseEntity {
  @Column({ name: 'training_id', type: 'uuid' })
  trainingId!: string;

  @Column({ name: 'employee_id', type: 'uuid' })
  employeeId!: string;

  @Column({ name: 'attended_at', type: 'timestamptz', nullable: true })
  attendedAt!: Date | null;

  @Column({
    name: 'attendance_method',
    type: 'enum',
    enum: AttendanceMethod,
    nullable: true,
  })
  attendanceMethod!: AttendanceMethod | null;

  @Column({ name: 'confirmed_by', type: 'uuid', nullable: true })
  confirmedBy!: string | null;

  @Column({ name: 'confirmation_statement', type: 'text', nullable: true })
  confirmationStatement!: string | null;

  @Column({
    name: 'evaluation_result',
    type: 'enum',
    enum: TrainingEvaluationResult,
    default: TrainingEvaluationResult.PENDING,
  })
  evaluationResult!: TrainingEvaluationResult;

  @Column({ name: 'evaluated_at', type: 'timestamptz', nullable: true })
  evaluatedAt!: Date | null;

  @Column({ name: 'evaluated_by', type: 'uuid', nullable: true })
  evaluatedBy!: string | null;

  @ManyToOne(() => SstTraining, (training) => training.participants, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'training_id' })
  training!: SstTraining;

  @ManyToOne(() => Employee, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'employee_id' })
  employee!: Employee;

  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'confirmed_by' })
  confirmer!: User | null;

  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'evaluated_by' })
  evaluator!: User | null;
}
