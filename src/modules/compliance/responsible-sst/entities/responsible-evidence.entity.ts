import { BaseEntity } from '@common/utils/entities/base.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Exclude, Expose } from 'class-transformer';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { EvidenceType } from '../types/responsible-sst.types';

@Entity('sst_responsible_evidence')
export class ResponsibleEvidence extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' })
  @Expose({ name: 'company_id' })
  companyId!: string;

  @Column({ name: 'evidence_type', type: 'enum', enum: EvidenceType })
  @Expose({ name: 'evidence_type' })
  evidenceType!: EvidenceType;

  @Column({ name: 'original_name', length: 255 })
  @Expose({ name: 'original_name' })
  originalName!: string;

  @Column({ name: 'storage_key', length: 500 })
  @Exclude()
  storageKey!: string;

  @Column({ name: 'mime_type', length: 100 })
  @Expose({ name: 'mime_type' })
  mimeType!: string;

  @Column({ name: 'size_bytes', type: 'int' })
  @Expose({ name: 'size_bytes' })
  sizeBytes!: number;

  @Column({ type: 'smallint' })
  version!: number;

  @Column({ name: 'is_current', default: true })
  @Expose({ name: 'is_current' })
  isCurrent!: boolean;

  @Column({ name: 'uploaded_by', type: 'uuid' })
  @Expose({ name: 'uploaded_by' })
  uploadedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'uploaded_by' })
  uploader!: User;
}
