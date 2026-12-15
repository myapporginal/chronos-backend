import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { EmergencyPlanVersion } from './emergency-plan-version.entity';

@Entity('emergency_plan_reviews')
export class EmergencyPlanReview extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ name: 'plan_version_id', type: 'uuid' }) planVersionId!: string;
  @Column({ name: 'reviewed_on', type: 'date' }) reviewedOn!: string;
  @Column({ type: 'text' }) notes!: string;
  @Column({ name: 'created_by', type: 'uuid' }) createdBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => EmergencyPlanVersion, (plan) => plan.reviews, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'plan_version_id' })
  planVersion!: EmergencyPlanVersion;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
}
