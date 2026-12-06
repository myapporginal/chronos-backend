import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { PolicyReviewOutcome } from '../sst-policy.types';
import { SstPolicyVersion } from './sst-policy-version.entity';

@Entity('sst_policy_reviews')
export class SstPolicyReview extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ name: 'policy_version_id', type: 'uuid' })
  policyVersionId!: string;

  @Column({ type: 'smallint' })
  year!: number;

  @Column({ name: 'reviewed_at', type: 'date' })
  reviewedAt!: string;

  @Column({ type: 'enum', enum: PolicyReviewOutcome })
  outcome!: PolicyReviewOutcome;

  @Column({ name: 'access_confirmed', type: 'boolean' })
  accessConfirmed!: boolean;

  @Column({ type: 'text', nullable: true })
  notes!: string | null;

  @Column({ name: 'reviewed_by', type: 'uuid' })
  reviewedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(() => SstPolicyVersion, (version) => version.reviews, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'policy_version_id' })
  policyVersion!: SstPolicyVersion;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'reviewed_by' })
  reviewer!: User;
}
