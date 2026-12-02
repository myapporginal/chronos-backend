import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { RiskAssessment } from '@modules/risk-management/risk-assessment/risk-assessment.entity';
import {
  Column,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import { TrainingModality, TrainingStatus } from '../types/training.types';
import { TrainingAttendanceLink } from './training-attendance-link.entity';
import { TrainingParticipant } from './training-participant.entity';

@Entity('sst_trainings')
export class SstTraining extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ type: 'varchar', length: 180 })
  title!: string;

  @Column({ type: 'text' })
  objective!: string;

  @Column({ name: 'scheduled_at', type: 'timestamptz' })
  scheduledAt!: Date;

  @Column({ name: 'duration_minutes', type: 'smallint' })
  durationMinutes!: number;

  @Column({ type: 'enum', enum: TrainingModality })
  modality!: TrainingModality;

  @Column({ type: 'varchar', length: 180, nullable: true })
  location!: string | null;

  @Column({ type: 'varchar', length: 180 })
  facilitator!: string;

  @Column({
    type: 'enum',
    enum: TrainingStatus,
    default: TrainingStatus.SCHEDULED,
  })
  status!: TrainingStatus;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt!: Date | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;

  @OneToMany(() => TrainingParticipant, (participant) => participant.training)
  participants!: TrainingParticipant[];

  @OneToMany(() => TrainingAttendanceLink, (link) => link.training)
  attendanceLinks!: TrainingAttendanceLink[];

  @ManyToMany(() => RiskAssessment)
  @JoinTable({
    name: 'sst_training_risks',
    joinColumn: { name: 'training_id', referencedColumnName: 'id' },
    inverseJoinColumn: {
      name: 'risk_assessment_id',
      referencedColumnName: 'id',
    },
  })
  risks!: RiskAssessment[];
}
