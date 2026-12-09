import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import {
  ArchiveCategory,
  RetentionTrigger,
} from '../services/documentary-archive-policy';

@Entity('documentary_archive_policy_versions')
export class ArchiveRetentionPolicyVersion extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ type: 'enum', enum: ArchiveCategory })
  category!: ArchiveCategory;

  @Column({ type: 'smallint' })
  version!: number;

  @Column({ name: 'retention_years', type: 'smallint' })
  retentionYears!: number;

  @Column({ type: 'enum', enum: RetentionTrigger })
  trigger!: RetentionTrigger;

  @Column({ name: 'legal_minimum_years', type: 'smallint', default: 0 })
  legalMinimumYears!: number;

  @Column({ name: 'is_current', type: 'boolean', default: true })
  isCurrent!: boolean;

  @Column({
    name: 'change_reason',
    type: 'varchar',
    length: 1000,
    nullable: true,
  })
  changeReason!: string | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
}
