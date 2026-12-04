import { BaseEntity } from '@common/utils/entities/base.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  Unique,
} from 'typeorm';
import { ComplianceCycleStatus } from '../types/compliance-cycle.types';
import { ComplianceApplicabilityVersion } from './compliance-applicability-version.entity';
import { StandardAssessment } from './standard-assessment.entity';

@Entity('compliance_cycles')
@Unique('UQ_compliance_cycles_company_year', ['companyId', 'year'])
export class ComplianceCycle extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ type: 'smallint' })
  year!: number;

  @Column({ name: 'start_date', type: 'date' })
  startDate!: string;

  @Column({ name: 'end_date', type: 'date' })
  endDate!: string;

  @Column({
    type: 'enum',
    enum: ComplianceCycleStatus,
    default: ComplianceCycleStatus.ACTIVE,
  })
  status!: ComplianceCycleStatus;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @OneToMany(() => ComplianceApplicabilityVersion, (version) => version.cycle)
  applicabilityVersions!: ComplianceApplicabilityVersion[];

  @OneToMany(() => StandardAssessment, (assessment) => assessment.cycle)
  assessments!: StandardAssessment[];
}
