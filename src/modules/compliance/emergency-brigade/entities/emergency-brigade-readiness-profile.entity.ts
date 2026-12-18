import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BrigadeOperationalRequirementSnapshot } from '../emergency-brigade.types';
import { EmergencyBrigadeVersion } from './emergency-brigade-version.entity';

@Entity('emergency_brigade_readiness_profiles')
export class EmergencyBrigadeReadinessProfile extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ name: 'brigade_version_id', type: 'uuid' })
  brigadeVersionId!: string;
  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  requirements!: BrigadeOperationalRequirementSnapshot[];
  @Column({ name: 'updated_by', type: 'uuid' }) updatedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => EmergencyBrigadeVersion, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'brigade_version_id' })
  brigadeVersion!: EmergencyBrigadeVersion;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'updated_by' })
  updater!: User;
}
