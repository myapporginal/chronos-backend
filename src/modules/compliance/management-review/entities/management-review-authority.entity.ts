import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { EvidenceDocument } from '@modules/evidence/entities/evidence-document.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';

@Entity('management_review_authorities')
export class ManagementReviewAuthority extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ name: 'user_id', type: 'uuid' }) userId!: string;
  @Column({ name: 'role_title', type: 'varchar', length: 180 })
  roleTitle!: string;
  @Column({ name: 'valid_from', type: 'date' }) validFrom!: string;
  @Column({ name: 'valid_until', type: 'date' }) validUntil!: string;
  @Column({ name: 'designation_evidence_document_id', type: 'uuid' })
  designationEvidenceDocumentId!: string;
  @Column({ name: 'configured_by', type: 'uuid' }) configuredBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;
  @ManyToOne(() => EvidenceDocument, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'designation_evidence_document_id' })
  designationEvidenceDocument!: EvidenceDocument;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'configured_by' })
  configurator!: User;
}
