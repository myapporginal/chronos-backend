import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { WorkArea } from '@modules/organization-structure/work-areas/work-area.entity';
import { WorkCenter } from '@modules/organization-structure/work-centers/work-center.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import {
  MaintenanceAssetCategory,
  MaintenanceAssetCriticality,
  MaintenanceAssetStatus,
} from '../maintenance.types';
import { MaintenancePlan } from './maintenance-plan.entity';

@Entity('maintenance_assets')
export class MaintenanceAsset extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ name: 'work_center_id', type: 'uuid' }) workCenterId!: string;
  @Column({ name: 'work_area_id', type: 'uuid', nullable: true })
  workAreaId!: string | null;
  @Column({ type: 'varchar', length: 80 }) code!: string;
  @Column({ type: 'varchar', length: 180 }) name!: string;
  @Column({ type: 'enum', enum: MaintenanceAssetCategory })
  category!: MaintenanceAssetCategory;
  @Column({ type: 'enum', enum: MaintenanceAssetCriticality })
  criticality!: MaintenanceAssetCriticality;
  @Column({ type: 'enum', enum: MaintenanceAssetStatus })
  status!: MaintenanceAssetStatus;
  @Column({ type: 'varchar', length: 120, nullable: true })
  manufacturer!: string | null;
  @Column({ type: 'varchar', length: 120, nullable: true })
  model!: string | null;
  @Column({
    name: 'serial_number',
    type: 'varchar',
    length: 120,
    nullable: true,
  })
  serialNumber!: string | null;
  @Column({ name: 'meter_unit', type: 'varchar', length: 40, nullable: true })
  meterUnit!: string | null;
  @Column({
    name: 'current_meter',
    type: 'numeric',
    precision: 14,
    scale: 2,
    nullable: true,
  })
  currentMeter!: number | null;
  @Column({ name: 'meter_updated_on', type: 'date', nullable: true })
  meterUpdatedOn!: string | null;
  @Column({ type: 'text', nullable: true }) notes!: string | null;
  @Column({ name: 'created_by', type: 'uuid' }) createdBy!: string;
  @Column({ name: 'updated_by', type: 'uuid' }) updatedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => WorkCenter, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'work_center_id' })
  workCenter!: WorkCenter;
  @ManyToOne(() => WorkArea, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'work_area_id' })
  workArea!: WorkArea | null;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'updated_by' })
  updater!: User;
  @OneToMany(() => MaintenancePlan, (plan) => plan.asset)
  plans!: MaintenancePlan[];
}
