import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { ResourceAllocationStatus } from '../resource-allocation.types';
import { ResourceAllocationApproval } from './resource-allocation-approval.entity';
import { ResourceAllocationItem } from './resource-allocation-item.entity';

@Entity('sst_resource_allocations')
export class ResourceAllocation extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ type: 'smallint' })
  year!: number;

  @Column({ name: 'current_version', type: 'smallint', default: 1 })
  currentVersion!: number;

  @Column({
    type: 'enum',
    enum: ResourceAllocationStatus,
    default: ResourceAllocationStatus.DRAFT,
  })
  status!: ResourceAllocationStatus;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @Column({ name: 'updated_by', type: 'uuid' })
  updatedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'updated_by' })
  updater!: User;

  @OneToMany(() => ResourceAllocationItem, (item) => item.allocation)
  items!: ResourceAllocationItem[];

  @OneToMany(
    () => ResourceAllocationApproval,
    (approval) => approval.allocation,
  )
  approvals!: ResourceAllocationApproval[];
}
