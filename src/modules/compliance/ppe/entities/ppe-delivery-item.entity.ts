import { BaseEntity } from '@common/utils/entities/base.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { PpeDeliveryItemStatus } from '../ppe.types';
import { PpeDelivery } from './ppe-delivery.entity';
import { PpeItem } from './ppe-item.entity';
import { PpeMatrixEntry } from './ppe-matrix-entry.entity';
import { PpeReplacement } from './ppe-replacement.entity';

@Entity('ppe_delivery_items')
export class PpeDeliveryItem extends BaseEntity {
  @Column({ name: 'delivery_id', type: 'uuid' }) deliveryId!: string;
  @Column({ name: 'ppe_item_id', type: 'uuid' }) ppeItemId!: string;
  @Column({ name: 'matrix_entry_id', type: 'uuid', nullable: true })
  matrixEntryId!: string | null;
  @Column({ type: 'smallint' }) quantity!: number;
  @Column({ type: 'varchar', length: 80, nullable: true }) size!: string | null;
  @Column({
    name: 'serial_number',
    type: 'varchar',
    length: 160,
    nullable: true,
  })
  serialNumber!: string | null;
  @Column({ name: 'item_snapshot', type: 'jsonb' })
  itemSnapshot!: Record<string, unknown>;
  @Column({ name: 'manufacturer_due_on', type: 'date', nullable: true })
  manufacturerDueOn!: string | null;
  @Column({ name: 'inspection_due_on', type: 'date', nullable: true })
  inspectionDueOn!: string | null;
  @Column({ type: 'enum', enum: PpeDeliveryItemStatus })
  status!: PpeDeliveryItemStatus;

  @ManyToOne(() => PpeDelivery, (delivery) => delivery.items, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'delivery_id' })
  delivery!: PpeDelivery;
  @ManyToOne(() => PpeItem, (item) => item.deliveryItems, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'ppe_item_id' })
  ppeItem!: PpeItem;
  @ManyToOne(() => PpeMatrixEntry, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'matrix_entry_id' })
  matrixEntry!: PpeMatrixEntry | null;
  @OneToMany(() => PpeReplacement, (replacement) => replacement.originalItem)
  replacements!: PpeReplacement[];
}
