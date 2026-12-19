import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { EvidenceVersionView } from '@modules/evidence/types/evidence.types';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import {
  PlanActivitySource,
  PlanActivityStatus,
  StandardAssessmentSourceSnapshot,
} from '../types/annual-plan.types';
import { AnnualPlan } from './annual-plan.entity';

@Entity('sst_annual_plan_activities')
export class AnnualPlanActivity extends BaseEntity {
  @Column({ name: 'plan_id', type: 'uuid' })
  planId!: string;

  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ type: 'varchar', length: 180 })
  title!: string;

  @Column({ type: 'text' })
  objective!: string;

  @Column({ type: 'text' })
  goal!: string;

  @Column({ name: 'responsible_employee_id', type: 'uuid', nullable: true })
  responsibleEmployeeId!: string | null;

  @Column({ name: 'responsible_name', type: 'varchar', length: 180 })
  responsibleName!: string;

  @Column({ type: 'text' })
  resources!: string;

  @Column({ name: 'start_date', type: 'date' })
  startDate!: string;

  @Column({ name: 'due_date', type: 'date' })
  dueDate!: string;

  @Column({
    type: 'enum',
    enum: PlanActivityStatus,
    default: PlanActivityStatus.PLANNED,
  })
  status!: PlanActivityStatus;

  @Column({ name: 'completion_date', type: 'date', nullable: true })
  completionDate!: string | null;

  @Column({
    type: 'enum',
    enum: PlanActivitySource,
    default: PlanActivitySource.MANUAL,
  })
  source!: PlanActivitySource;

  @Column({ name: 'source_id', type: 'uuid', nullable: true })
  sourceId!: string | null;

  @Column({ name: 'source_snapshot', type: 'jsonb', nullable: true })
  sourceSnapshot!: StandardAssessmentSourceSnapshot | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @Column({ name: 'updated_by', type: 'uuid' })
  updatedBy!: string;

  @ManyToOne(() => AnnualPlan, (plan) => plan.activities, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'plan_id' })
  plan!: AnnualPlan;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(() => Employee, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'responsible_employee_id' })
  responsibleEmployee!: Employee | null;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'updated_by' })
  updater!: User;

  evidence!: EvidenceVersionView[];
}
