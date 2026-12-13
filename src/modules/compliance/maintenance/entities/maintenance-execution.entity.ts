import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { MaintenanceAsset } from './maintenance-asset.entity';
import { MaintenancePlan } from './maintenance-plan.entity';

@Entity('maintenance_executions')
export class MaintenanceExecution extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ name: 'asset_id', type: 'uuid' }) assetId!: string;
  @Column({ name: 'plan_id', type: 'uuid' }) planId!: string;
  @Column({ name: 'plan_revision', type: 'smallint' }) planRevision!: number;
  @Column({ name: 'plan_snapshot', type: 'jsonb' })
  planSnapshot!: Record<string, unknown>;
  @Column({ name: 'scheduled_due_on', type: 'date', nullable: true })
  scheduledDueOn!: string | null;
  @Column({
    name: 'scheduled_due_meter',
    type: 'numeric',
    precision: 14,
    scale: 2,
    nullable: true,
  })
  scheduledDueMeter!: number | null;
  @Column({ name: 'performed_on', type: 'date' }) performedOn!: string;
  @Column({
    name: 'meter_reading',
    type: 'numeric',
    precision: 14,
    scale: 2,
    nullable: true,
  })
  meterReading!: number | null;
  @Column({ name: 'provider_name', type: 'varchar', length: 180 })
  providerName!: string;
  @Column({ name: 'report_reference', type: 'varchar', length: 180 })
  reportReference!: string;
  @Column({ type: 'text' }) result!: string;
  @Column({ name: 'next_due_on', type: 'date', nullable: true })
  nextDueOn!: string | null;
  @Column({
    name: 'next_due_meter',
    type: 'numeric',
    precision: 14,
    scale: 2,
    nullable: true,
  })
  nextDueMeter!: number | null;
  @Column({ name: 'created_by', type: 'uuid' }) createdBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => MaintenanceAsset, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'asset_id' })
  asset!: MaintenanceAsset;
  @ManyToOne(() => MaintenancePlan, (plan) => plan.executions, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'plan_id' })
  plan!: MaintenancePlan;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
}
