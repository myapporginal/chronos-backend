import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { PpeReplacementReason } from '../ppe.types';
import { PpeDeliveryItem } from './ppe-delivery-item.entity';

@Entity('ppe_replacements')
export class PpeReplacement extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ type: 'smallint' }) year!: number;
  @Column({ name: 'original_item_id', type: 'uuid' }) originalItemId!: string;
  @Column({ name: 'replacement_item_id', type: 'uuid' })
  replacementItemId!: string;
  @Column({ type: 'enum', enum: PpeReplacementReason })
  reason!: PpeReplacementReason;
  @Column({ name: 'occurred_on', type: 'date' }) occurredOn!: string;
  @Column({ type: 'text' }) notes!: string;
  @Column({ name: 'created_by', type: 'uuid' }) createdBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => PpeDeliveryItem, (item) => item.replacements, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'original_item_id' })
  originalItem!: PpeDeliveryItem;
  @ManyToOne(() => PpeDeliveryItem, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'replacement_item_id' })
  replacementItem!: PpeDeliveryItem;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
}
