import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { EvidenceDocument } from '@modules/evidence/entities/evidence-document.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import {
  HealthDiagnosisPriority,
  HealthDiagnosisResponsibleSnapshot,
  HealthDiagnosisSnapshot,
  HealthDiagnosisStatus,
} from '../health-diagnosis.types';
import type { HealthDiagnosisComponentKey } from '../services/health-diagnosis-closure';

@Entity('health_diagnoses')
@Unique('UQ_health_diagnosis_company_year_revision', [
  'companyId',
  'year',
  'revision',
])
export class HealthDiagnosis extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ type: 'smallint' }) year!: number;
  @Column({ type: 'smallint', default: 1 }) revision!: number;
  @Column({ name: 'cutoff_date', type: 'date' }) cutoffDate!: string;
  @Column({
    type: 'enum',
    enum: HealthDiagnosisStatus,
    default: HealthDiagnosisStatus.DRAFT,
  })
  status!: HealthDiagnosisStatus;
  @Column({
    name: 'correction_reason',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  correctionReason!: string | null;
  @Column({ name: 'previous_revision_id', type: 'uuid', nullable: true })
  previousRevisionId!: string | null;

  @Column({
    name: 'provider_name',
    type: 'varchar',
    length: 180,
    nullable: true,
  })
  providerName!: string | null;
  @Column({
    name: 'professional_name',
    type: 'varchar',
    length: 180,
    nullable: true,
  })
  professionalName!: string | null;
  @Column({
    name: 'professional_license',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  professionalLicense!: string | null;
  @Column({ name: 'issued_on', type: 'date', nullable: true }) issuedOn!:
    | string
    | null;
  @Column({ name: 'period_start', type: 'date', nullable: true }) periodStart!:
    | string
    | null;
  @Column({ name: 'period_end', type: 'date', nullable: true }) periodEnd!:
    | string
    | null;
  @Column({ name: 'evaluated_count', type: 'integer', nullable: true })
  evaluatedCount!: number | null;
  @Column({
    name: 'receiver_name',
    type: 'varchar',
    length: 180,
    nullable: true,
  })
  receiverName!: string | null;
  @Column({ name: 'is_anonymized', type: 'boolean', default: false })
  isAnonymized!: boolean;
  @Column({
    name: 'completed_components',
    type: 'jsonb',
    default: () => "'[]'::jsonb",
  })
  completedComponents!: HealthDiagnosisComponentKey[];
  @Column({ type: 'text', nullable: true }) conclusion!: string | null;
  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  priorities!: HealthDiagnosisPriority[];
  @Column({ name: 'evidence_document_id', type: 'uuid', nullable: true })
  evidenceDocumentId!: string | null;

  @Column({ name: 'profile_snapshot', type: 'jsonb', nullable: true })
  profileSnapshot!: HealthDiagnosisSnapshot['profile'] | null;
  @Column({ name: 'closure_snapshot', type: 'jsonb', nullable: true })
  closureSnapshot!: HealthDiagnosisSnapshot | null;
  @Column({ name: 'snapshot_hash', type: 'char', length: 64, nullable: true })
  snapshotHash!: string | null;
  @Column({ name: 'responsible_snapshot', type: 'jsonb', nullable: true })
  responsibleSnapshot!: HealthDiagnosisResponsibleSnapshot | null;
  @Column({ name: 'closed_at', type: 'timestamptz', nullable: true })
  closedAt!: Date | null;
  @Column({ name: 'closed_by', type: 'uuid', nullable: true }) closedBy!:
    | string
    | null;
  @Column({ name: 'created_by', type: 'uuid' }) createdBy!: string;
  @Column({ name: 'updated_by', type: 'uuid' }) updatedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => EvidenceDocument, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'evidence_document_id' })
  evidenceDocument!: EvidenceDocument | null;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'updated_by' })
  updater!: User;
}
