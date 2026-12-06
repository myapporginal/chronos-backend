import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { LegalRepresentative } from '../../legal-representative/entities/legal-representative.entity';
import type { ResourceAllocationSnapshot } from '../resource-allocation.types';
import { ResourceAllocation } from './resource-allocation.entity';

@Entity('sst_resource_allocation_approvals')
export class ResourceAllocationApproval extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ name: 'allocation_id', type: 'uuid' })
  allocationId!: string;

  @Column({ type: 'smallint' })
  version!: number;

  @Column({ name: 'representative_id', type: 'uuid' })
  representativeId!: string;

  @Column({ name: 'accepted_by', type: 'uuid' })
  acceptedBy!: string;

  @Column({ name: 'accepted_at', type: 'timestamptz' })
  acceptedAt!: Date;

  @Column({ name: 'role_snapshot', type: 'varchar', length: 180 })
  roleSnapshot!: string;

  @Column({ name: 'declaration_version', type: 'varchar', length: 60 })
  declarationVersion!: string;

  @Column({ name: 'declaration_text', type: 'text' })
  declarationText!: string;

  @Column({ type: 'jsonb' })
  snapshot!: ResourceAllocationSnapshot;

  @Column({ name: 'snapshot_hash', type: 'char', length: 64 })
  snapshotHash!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(() => ResourceAllocation, (allocation) => allocation.approvals, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'allocation_id' })
  allocation!: ResourceAllocation;

  @ManyToOne(() => LegalRepresentative, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'representative_id' })
  representative!: LegalRepresentative;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'accepted_by' })
  acceptingUser!: User;
}
