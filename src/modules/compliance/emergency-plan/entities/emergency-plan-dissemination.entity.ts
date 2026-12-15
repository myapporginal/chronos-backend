import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import {
  EmergencyPlanAttendeeSnapshot,
  EmergencyPlanDisseminationCoverageSnapshot,
  EmergencyPlanDisseminationMethod,
} from '../emergency-plan.types';
import { EmergencyPlanVersion } from './emergency-plan-version.entity';

@Entity('emergency_plan_disseminations')
export class EmergencyPlanDissemination extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ name: 'plan_version_id', type: 'uuid' }) planVersionId!: string;
  @Column({ name: 'occurred_on', type: 'date' }) occurredOn!: string;
  @Column({ type: 'enum', enum: EmergencyPlanDisseminationMethod })
  method!: EmergencyPlanDisseminationMethod;
  @Column({ name: 'responsible_name', type: 'varchar', length: 180 })
  responsibleName!: string;
  @Column({ name: 'access_channel', type: 'varchar', length: 240 })
  accessChannel!: string;
  @Column({ type: 'jsonb' })
  coverage!: EmergencyPlanDisseminationCoverageSnapshot[];
  @Column({ type: 'jsonb' }) attendees!: EmergencyPlanAttendeeSnapshot[];
  @Column({ type: 'text', nullable: true }) notes!: string | null;
  @Column({ name: 'created_by', type: 'uuid' }) createdBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => EmergencyPlanVersion, (plan) => plan.disseminations, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'plan_version_id' })
  planVersion!: EmergencyPlanVersion;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
}
