import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { EvidenceDocument } from '@modules/evidence/entities/evidence-document.entity';
import { EvidenceVersion } from '@modules/evidence/entities/evidence-version.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { PolicySourceType, PolicyVersionStatus } from '../sst-policy.types';
import { SstPolicyDissemination } from './sst-policy-dissemination.entity';
import { SstPolicyPublicationAcceptance } from './sst-policy-publication-acceptance.entity';
import { SstPolicyReview } from './sst-policy-review.entity';

@Entity('sst_policy_versions')
export class SstPolicyVersion extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ name: 'version_number', type: 'smallint' })
  versionNumber!: number;

  @Column({ name: 'source_type', type: 'enum', enum: PolicySourceType })
  sourceType!: PolicySourceType;

  @Column({ type: 'varchar', length: 180 })
  title!: string;

  @Column({ type: 'text', nullable: true })
  body!: string | null;

  @Column({ name: 'effective_date', type: 'date' })
  effectiveDate!: string;

  @Column({ name: 'company_specific_confirmed', type: 'boolean' })
  companySpecificConfirmed!: boolean;

  @Column({ name: 'scope_confirmed', type: 'boolean' })
  scopeConfirmed!: boolean;

  @Column({ name: 'hazard_control_confirmed', type: 'boolean' })
  hazardControlConfirmed!: boolean;

  @Column({ name: 'worker_protection_confirmed', type: 'boolean' })
  workerProtectionConfirmed!: boolean;

  @Column({ name: 'legal_compliance_confirmed', type: 'boolean' })
  legalComplianceConfirmed!: boolean;

  @Column({
    type: 'enum',
    enum: PolicyVersionStatus,
    default: PolicyVersionStatus.DRAFT,
  })
  status!: PolicyVersionStatus;

  @Column({ name: 'signed_document_id', type: 'uuid', nullable: true })
  signedDocumentId!: string | null;

  @Column({ name: 'signed_evidence_version_id', type: 'uuid', nullable: true })
  signedEvidenceVersionId!: string | null;

  @Column({ name: 'published_at', type: 'timestamptz', nullable: true })
  publishedAt!: Date | null;

  @Column({ name: 'published_by', type: 'uuid', nullable: true })
  publishedBy!: string | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @Column({ name: 'updated_by', type: 'uuid' })
  updatedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(() => EvidenceDocument, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'signed_document_id' })
  signedDocument!: EvidenceDocument | null;

  @ManyToOne(() => EvidenceVersion, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'signed_evidence_version_id' })
  signedEvidenceVersion!: EvidenceVersion | null;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'updated_by' })
  updater!: User;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'published_by' })
  publisher!: User | null;

  @OneToMany(
    () => SstPolicyPublicationAcceptance,
    (acceptance) => acceptance.policyVersion,
  )
  acceptances!: SstPolicyPublicationAcceptance[];

  @OneToMany(
    () => SstPolicyDissemination,
    (dissemination) => dissemination.policyVersion,
  )
  disseminations!: SstPolicyDissemination[];

  @OneToMany(() => SstPolicyReview, (review) => review.policyVersion)
  reviews!: SstPolicyReview[];
}
