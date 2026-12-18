import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { EmergencyPlanVersion } from '../../emergency-plan/entities/emergency-plan-version.entity';
import {
  BrigadeCoverageRequirementSnapshot,
  BrigadeMemberSnapshot,
  EmergencyBrigadeStatus,
} from '../emergency-brigade.types';

@Entity('emergency_brigade_versions')
export class EmergencyBrigadeVersion extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ name: 'validity_year', type: 'smallint' }) validityYear!: number;
  @Column({ name: 'version_number', type: 'smallint' }) versionNumber!: number;
  @Column({ type: 'enum', enum: EmergencyBrigadeStatus })
  status!: EmergencyBrigadeStatus;
  @Column({ name: 'plan_version_id', type: 'uuid' }) planVersionId!: string;
  @Column({ type: 'varchar', length: 200 }) title!: string;
  @Column({
    name: 'coverage_requirements',
    type: 'jsonb',
    default: () => "'[]'::jsonb",
  })
  coverageRequirements!: BrigadeCoverageRequirementSnapshot[];
  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  members!: BrigadeMemberSnapshot[];
  @Column({ type: 'text', nullable: true }) notes!: string | null;
  @Column({ name: 'document_id', type: 'uuid', nullable: true })
  documentId!: string | null;
  @Column({ name: 'evidence_version_id', type: 'uuid', nullable: true })
  evidenceVersionId!: string | null;
  @Column({ name: 'document_hash', type: 'char', length: 64, nullable: true })
  documentHash!: string | null;
  @Column({ name: 'formalized_at', type: 'timestamptz', nullable: true })
  formalizedAt!: Date | null;
  @Column({ name: 'formalized_by', type: 'uuid', nullable: true })
  formalizedBy!: string | null;
  @Column({
    name: 'authority_type',
    type: 'varchar',
    length: 40,
    nullable: true,
  })
  authorityType!: 'legal_representative' | 'delegated' | null;
  @Column({
    name: 'authority_role_snapshot',
    type: 'varchar',
    length: 160,
    nullable: true,
  })
  authorityRoleSnapshot!: string | null;
  @Column({
    name: 'authority_name_snapshot',
    type: 'varchar',
    length: 220,
    nullable: true,
  })
  authorityNameSnapshot!: string | null;
  @Column({ name: 'created_by', type: 'uuid' }) createdBy!: string;
  @Column({ name: 'updated_by', type: 'uuid' }) updatedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => EmergencyPlanVersion, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'plan_version_id' })
  planVersion!: EmergencyPlanVersion;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'updated_by' })
  updater!: User;
  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'formalized_by' })
  formalizer!: User | null;
}
