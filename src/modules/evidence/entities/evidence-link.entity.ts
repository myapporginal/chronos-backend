import { BaseEntity } from '@common/utils/entities/base.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { EvidenceTargetType } from '../types/evidence.types';
import { EvidenceDocument } from './evidence-document.entity';

@Entity('evidence_links')
export class EvidenceLink extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ name: 'document_id', type: 'uuid' })
  documentId!: string;

  @Column({
    name: 'standard_code',
    type: 'varchar',
    length: 20,
    nullable: true,
  })
  standardCode!: string | null;

  @Column({ name: 'target_type', type: 'enum', enum: EvidenceTargetType })
  targetType!: EvidenceTargetType;

  @Column({ name: 'target_id', type: 'uuid' })
  targetId!: string;

  @Column({ name: 'context_key', type: 'varchar', length: 160, nullable: true })
  contextKey!: string | null;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(() => EvidenceDocument, (document) => document.links, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'document_id' })
  document!: EvidenceDocument;
}
