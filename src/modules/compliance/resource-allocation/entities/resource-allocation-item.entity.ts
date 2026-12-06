import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { AnnualPlanActivity } from '@modules/compliance/annual-plan/entities/annual-plan-activity.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import type { ValueTransformer } from 'typeorm';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { ResourceType } from '../resource-allocation.types';
import { ResourceAllocation } from './resource-allocation.entity';

const moneyTransformer: ValueTransformer = {
  to: (value: number) => value,
  from: (value: string) => Number(value),
};

@Entity('sst_resource_allocation_items')
export class ResourceAllocationItem extends BaseEntity {
  @Column({ name: 'allocation_id', type: 'uuid' })
  allocationId!: string;

  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ name: 'resource_type', type: 'enum', enum: ResourceType })
  resourceType!: ResourceType;

  @Column({ type: 'varchar', length: 180 })
  category!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ name: 'funding_source', type: 'varchar', length: 180 })
  fundingSource!: string;

  @Column({
    name: 'planned_amount',
    type: 'numeric',
    precision: 15,
    scale: 2,
    transformer: moneyTransformer,
  })
  plannedAmount!: number;

  @Column({
    name: 'executed_amount',
    type: 'numeric',
    precision: 15,
    scale: 2,
    default: 0,
    transformer: moneyTransformer,
  })
  executedAmount!: number;

  @Column({ name: 'responsible_employee_id', type: 'uuid', nullable: true })
  responsibleEmployeeId!: string | null;

  @Column({ name: 'responsible_name', type: 'varchar', length: 180 })
  responsibleName!: string;

  @Column({ name: 'annual_plan_activity_id', type: 'uuid', nullable: true })
  annualPlanActivityId!: string | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @Column({ name: 'updated_by', type: 'uuid' })
  updatedBy!: string;

  @ManyToOne(() => ResourceAllocation, (allocation) => allocation.items, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'allocation_id' })
  allocation!: ResourceAllocation;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(() => Employee, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'responsible_employee_id' })
  responsibleEmployee!: Employee | null;

  @ManyToOne(() => AnnualPlanActivity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'annual_plan_activity_id' })
  annualPlanActivity!: AnnualPlanActivity | null;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'updated_by' })
  updater!: User;
}
