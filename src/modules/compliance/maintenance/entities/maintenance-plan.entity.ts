import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import {
  MaintenanceCalendarUnit,
  MaintenanceSourceType,
  MaintenanceTriggerMode,
} from '../maintenance.types';
import { MaintenanceAsset } from './maintenance-asset.entity';
import { MaintenanceExecution } from './maintenance-execution.entity';

@Entity('maintenance_plans')
export class MaintenancePlan extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ name: 'asset_id', type: 'uuid' }) assetId!: string;
  @Column({ type: 'smallint' }) year!: number;
  @Column({ type: 'varchar', length: 180 }) name!: string;
  @Column({ name: 'responsible_name', type: 'varchar', length: 180 })
  responsibleName!: string;
  @Column({ name: 'source_type', type: 'enum', enum: MaintenanceSourceType })
  sourceType!: MaintenanceSourceType;
  @Column({ name: 'source_reference', type: 'varchar', length: 300 })
  sourceReference!: string;
  @Column({ name: 'trigger_mode', type: 'enum', enum: MaintenanceTriggerMode })
  triggerMode!: MaintenanceTriggerMode;
  @Column({ name: 'calendar_interval_value', type: 'integer', nullable: true })
  calendarIntervalValue!: number | null;
  @Column({
    name: 'calendar_interval_unit',
    type: 'enum',
    enum: MaintenanceCalendarUnit,
    nullable: true,
  })
  calendarIntervalUnit!: MaintenanceCalendarUnit | null;
  @Column({
    name: 'meter_interval',
    type: 'numeric',
    precision: 14,
    scale: 2,
    nullable: true,
  })
  meterInterval!: number | null;
  @Column({ name: 'meter_unit', type: 'varchar', length: 40, nullable: true })
  meterUnit!: string | null;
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
  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;
  @Column({ type: 'smallint', default: 1 }) revision!: number;
  @Column({ name: 'created_by', type: 'uuid' }) createdBy!: string;
  @Column({ name: 'updated_by', type: 'uuid' }) updatedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => MaintenanceAsset, (asset) => asset.plans, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'asset_id' })
  asset!: MaintenanceAsset;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'updated_by' })
  updater!: User;
  @OneToMany(() => MaintenanceExecution, (execution) => execution.plan)
  executions!: MaintenanceExecution[];
}
