import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { PpeCategory } from '../ppe.types';
import { PpeDeliveryItem } from './ppe-delivery-item.entity';
import { PpeMatrixEntry } from './ppe-matrix-entry.entity';

@Entity('ppe_items')
export class PpeItem extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ type: 'varchar', length: 80 }) code!: string;
  @Column({ type: 'varchar', length: 180 }) name!: string;
  @Column({ type: 'enum', enum: PpeCategory }) category!: PpeCategory;
  @Column({ type: 'varchar', length: 160, nullable: true })
  manufacturer!: string | null;
  @Column({ type: 'varchar', length: 160, nullable: true })
  reference!: string | null;
  @Column({ name: 'standard_reference', type: 'varchar', length: 240 })
  standardReference!: string;
  @Column({ name: 'requires_size', default: false }) requiresSize!: boolean;
  @Column({ name: 'requires_serial', default: false }) requiresSerial!: boolean;
  @Column({
    name: 'manufacturer_interval_days',
    type: 'integer',
    nullable: true,
  })
  manufacturerIntervalDays!: number | null;
  @Column({ name: 'inspection_interval_days', type: 'integer', nullable: true })
  inspectionIntervalDays!: number | null;
  @Column({ name: 'replace_on_damage', default: true })
  replaceOnDamage!: boolean;
  @Column({ name: 'replace_on_loss', default: true }) replaceOnLoss!: boolean;
  @Column({ name: 'replace_on_condition_change', default: true })
  replaceOnConditionChange!: boolean;
  @Column({ name: 'is_active', default: true }) isActive!: boolean;
  @Column({ name: 'created_by', type: 'uuid' }) createdBy!: string;
  @Column({ name: 'updated_by', type: 'uuid' }) updatedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'updated_by' })
  updater!: User;
  @OneToMany(() => PpeMatrixEntry, (entry) => entry.item)
  matrixEntries!: PpeMatrixEntry[];
  @OneToMany(() => PpeDeliveryItem, (item) => item.ppeItem)
  deliveryItems!: PpeDeliveryItem[];
}
