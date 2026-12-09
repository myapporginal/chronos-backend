import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { EvidenceDocument } from '@modules/evidence/entities/evidence-document.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { ArchiveCategory } from '../services/documentary-archive-policy';
import { ArchiveRetentionPolicyVersion } from './archive-retention-policy-version.entity';

@Entity('documentary_archive_records')
export class ArchiveDocumentRecord extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ name: 'document_id', type: 'uuid' })
  documentId!: string;

  @Column({ type: 'enum', enum: ArchiveCategory })
  category!: ArchiveCategory;

  @Column({ name: 'policy_version_id', type: 'uuid' })
  policyVersionId!: string;

  @Column({ name: 'custodian_name', type: 'varchar', length: 180 })
  custodianName!: string;

  @Column({ name: 'storage_location', type: 'varchar', length: 240 })
  storageLocation!: string;

  @Column({ name: 'retention_start_date', type: 'date', nullable: true })
  retentionStartDate!: string | null;

  @Column({
    name: 'retention_years_override',
    type: 'smallint',
    nullable: true,
  })
  retentionYearsOverride!: number | null;

  @Column({
    name: 'extension_reason',
    type: 'varchar',
    length: 1000,
    nullable: true,
  })
  extensionReason!: string | null;

  @Column({ name: 'configured_by', type: 'uuid' })
  configuredBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(() => EvidenceDocument, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'document_id' })
  document!: EvidenceDocument;

  @ManyToOne(() => ArchiveRetentionPolicyVersion, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'policy_version_id' })
  policyVersion!: ArchiveRetentionPolicyVersion;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'configured_by' })
  configuringUser!: User;
}
