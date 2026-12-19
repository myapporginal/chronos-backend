import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { EvidenceSensitivity } from '../types/evidence.types';
import { EvidenceLink } from './evidence-link.entity';
import { EvidenceVersion } from './evidence-version.entity';

@Entity('evidence_documents')
export class EvidenceDocument extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ name: 'validity_year', type: 'smallint' })
  validityYear!: number;

  @Column({ type: 'varchar', length: 100 })
  classification!: string;

  @Column({ type: 'enum', enum: EvidenceSensitivity })
  sensitivity!: EvidenceSensitivity;

  @Column({ name: 'slot_hash', type: 'char', length: 64 })
  slotHash!: string;

  @Column({ name: 'current_version_id', type: 'uuid', nullable: true })
  currentVersionId!: string | null;

  @Column({
    name: 'current_content_hash',
    type: 'char',
    length: 64,
    nullable: true,
  })
  currentContentHash!: string | null;

  @Column({ name: 'valid_from', type: 'date', nullable: true })
  validFrom!: string | null;

  @Column({ name: 'valid_until', type: 'date', nullable: true })
  validUntil!: string | null;

  @Column({ name: 'review_due_on', type: 'date', nullable: true })
  reviewDueOn!: string | null;

  @Column({
    name: 'validity_source',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  validitySource!: string | null;

  @Column({ name: 'warning_days', type: 'smallint', default: 30 })
  warningDays!: number;

  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  metadata!: Record<string, unknown>;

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

  @OneToMany(() => EvidenceVersion, (version) => version.document)
  versions!: EvidenceVersion[];

  @OneToMany(() => EvidenceLink, (link) => link.document)
  links!: EvidenceLink[];
}
