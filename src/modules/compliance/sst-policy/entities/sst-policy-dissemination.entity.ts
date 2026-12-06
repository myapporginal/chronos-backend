import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { CopasstPeriod } from '../../copasst/entities/copasst-period.entity';
import {
  DisseminationAudience,
  DisseminationMethod,
} from '../sst-policy.types';
import { SstPolicyVersion } from './sst-policy-version.entity';

@Entity('sst_policy_disseminations')
export class SstPolicyDissemination extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ name: 'policy_version_id', type: 'uuid' })
  policyVersionId!: string;

  @Column({ type: 'enum', enum: DisseminationAudience })
  audience!: DisseminationAudience;

  @Column({ type: 'enum', enum: DisseminationMethod })
  method!: DisseminationMethod;

  @Column({ name: 'communicated_at', type: 'date' })
  communicatedAt!: string;

  @Column({ name: 'access_channel', type: 'varchar', length: 240 })
  accessChannel!: string;

  @Column({ name: 'employee_target', type: 'integer', default: 0 })
  employeeTarget!: number;

  @Column({ name: 'employee_reached', type: 'integer', default: 0 })
  employeeReached!: number;

  @Column({ name: 'contractor_target', type: 'integer', default: 0 })
  contractorTarget!: number;

  @Column({ name: 'contractor_reached', type: 'integer', default: 0 })
  contractorReached!: number;

  @Column({ name: 'copasst_period_id', type: 'uuid', nullable: true })
  copasstPeriodId!: string | null;

  @Column({ type: 'text', nullable: true })
  notes!: string | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(() => SstPolicyVersion, (version) => version.disseminations, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'policy_version_id' })
  policyVersion!: SstPolicyVersion;

  @ManyToOne(() => CopasstPeriod, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'copasst_period_id' })
  copasstPeriod!: CopasstPeriod | null;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
}
