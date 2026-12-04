import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { ComplianceCycle } from './compliance-cycle.entity';

@Entity('compliance_applicability_versions')
@Unique('UQ_compliance_applicability_cycle_version', ['cycleId', 'version'])
export class ComplianceApplicabilityVersion extends BaseEntity {
  @Column({ name: 'cycle_id', type: 'uuid' })
  cycleId!: string;

  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ type: 'smallint' })
  version!: number;

  @Column({ name: 'employee_count', type: 'int' })
  employeeCount!: number;

  @Column({ name: 'risk_class', type: 'smallint' })
  riskClass!: number;

  @Column({ name: 'applicable_article', type: 'smallint' })
  applicableArticle!: number;

  @Column({ name: 'applicable_standard_count', type: 'smallint' })
  applicableStandardCount!: number;

  @Column({ name: 'effective_from', type: 'timestamptz' })
  effectiveFrom!: Date;

  @Column({ name: 'effective_to', type: 'timestamptz', nullable: true })
  effectiveTo!: Date | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @ManyToOne(() => ComplianceCycle, (cycle) => cycle.applicabilityVersions, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'cycle_id' })
  cycle!: ComplianceCycle;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
}
