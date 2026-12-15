import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import {
  EmergencyPlanComponentSnapshot,
  EmergencyPlanCoverageSnapshot,
  EmergencyPlanStatus,
} from '../emergency-plan.types';
import { EmergencyPlanDissemination } from './emergency-plan-dissemination.entity';
import { EmergencyPlanReview } from './emergency-plan-review.entity';

@Entity('emergency_plan_versions')
export class EmergencyPlanVersion extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ name: 'validity_year', type: 'smallint' }) validityYear!: number;
  @Column({ name: 'version_number', type: 'smallint' }) versionNumber!: number;
  @Column({ type: 'enum', enum: EmergencyPlanStatus })
  status!: EmergencyPlanStatus;
  @Column({ type: 'varchar', length: 200 }) title!: string;
  @Column({ name: 'effective_from', type: 'date' }) effectiveFrom!: string;
  @Column({ name: 'valid_until', type: 'date', nullable: true })
  validUntil!: string | null;
  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  coverage!: EmergencyPlanCoverageSnapshot[];
  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  components!: EmergencyPlanComponentSnapshot[];
  @Column({ type: 'text', nullable: true }) notes!: string | null;
  @Column({ name: 'document_id', type: 'uuid', nullable: true })
  documentId!: string | null;
  @Column({ name: 'evidence_version_id', type: 'uuid', nullable: true })
  evidenceVersionId!: string | null;
  @Column({ name: 'document_hash', type: 'char', length: 64, nullable: true })
  documentHash!: string | null;
  @Column({ name: 'published_at', type: 'timestamptz', nullable: true })
  publishedAt!: Date | null;
  @Column({ name: 'published_by', type: 'uuid', nullable: true })
  publishedBy!: string | null;
  @Column({
    name: 'approval_role_snapshot',
    type: 'varchar',
    length: 160,
    nullable: true,
  })
  approvalRoleSnapshot!: string | null;
  @Column({ name: 'created_by', type: 'uuid' }) createdBy!: string;
  @Column({ name: 'updated_by', type: 'uuid' }) updatedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'updated_by' })
  updater!: User;
  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'published_by' })
  publisher!: User | null;
  @OneToMany(() => EmergencyPlanDissemination, (item) => item.planVersion)
  disseminations!: EmergencyPlanDissemination[];
  @OneToMany(() => EmergencyPlanReview, (item) => item.planVersion)
  reviews!: EmergencyPlanReview[];
}
