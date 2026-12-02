import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { LegalRepresentative } from '../../legal-representative/entities/legal-representative.entity';
import { AnnualPlan } from './annual-plan.entity';

@Entity('sst_annual_plan_acceptances')
export class AnnualPlanAcceptance extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ name: 'plan_id', type: 'uuid' }) planId!: string;
  @Column({ type: 'smallint' }) version!: number;
  @Column({ name: 'representative_id', type: 'uuid' })
  representativeId!: string;
  @Column({ name: 'accepted_by', type: 'uuid' }) acceptedBy!: string;
  @Column({ name: 'accepted_at', type: 'timestamptz' }) acceptedAt!: Date;
  @Column({ name: 'declaration_version', type: 'varchar', length: 50 })
  declarationVersion!: string;
  @Column({ name: 'declaration_text', type: 'text' }) declarationText!: string;
  @Column({ type: 'jsonb' }) snapshot!: Record<string, unknown>;
  @Column({ name: 'snapshot_hash', type: 'char', length: 64 })
  snapshotHash!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => AnnualPlan, (plan) => plan.acceptances, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'plan_id' })
  plan!: AnnualPlan;
  @ManyToOne(() => LegalRepresentative, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'representative_id' })
  representative!: LegalRepresentative;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'accepted_by' })
  acceptingUser!: User;
}
