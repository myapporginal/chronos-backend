import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { LegalRepresentative } from '../../legal-representative/entities/legal-representative.entity';
import type { PolicyPublicationSnapshot } from '../sst-policy.types';
import { SstPolicyVersion } from './sst-policy-version.entity';

@Entity('sst_policy_publication_acceptances')
export class SstPolicyPublicationAcceptance extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ name: 'policy_version_id', type: 'uuid' })
  policyVersionId!: string;

  @Column({ name: 'representative_id', type: 'uuid' })
  representativeId!: string;

  @Column({ name: 'accepted_by', type: 'uuid' })
  acceptedBy!: string;

  @Column({ name: 'accepted_at', type: 'timestamptz' })
  acceptedAt!: Date;

  @Column({ name: 'role_snapshot', type: 'varchar', length: 180 })
  roleSnapshot!: string;

  @Column({ name: 'declaration_version', type: 'varchar', length: 60 })
  declarationVersion!: string;

  @Column({ name: 'declaration_text', type: 'text' })
  declarationText!: string;

  @Column({ type: 'jsonb' })
  snapshot!: PolicyPublicationSnapshot;

  @Column({ name: 'snapshot_hash', type: 'char', length: 64 })
  snapshotHash!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(() => SstPolicyVersion, (version) => version.acceptances, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'policy_version_id' })
  policyVersion!: SstPolicyVersion;

  @ManyToOne(() => LegalRepresentative, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'representative_id' })
  representative!: LegalRepresentative;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'accepted_by' })
  acceptingUser!: User;
}
