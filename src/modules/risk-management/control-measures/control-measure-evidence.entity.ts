import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Exclude } from 'class-transformer';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { ControlMeasure } from './control-measure.entity';

@Entity('control_measure_evidence')
export class ControlMeasureEvidence extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ name: 'measure_id', type: 'uuid' })
  measureId!: string;

  @Column({ name: 'original_name', length: 255 })
  originalName!: string;

  @Column({ name: 'storage_key', length: 500 })
  @Exclude()
  storageKey!: string;

  @Column({ name: 'mime_type', length: 100 })
  mimeType!: string;

  @Column({ name: 'size_bytes', type: 'int' })
  sizeBytes!: number;

  @Column({ type: 'smallint' })
  version!: number;

  @Column({ name: 'is_current', default: true })
  isCurrent!: boolean;

  @Column({ name: 'uploaded_by', type: 'uuid' })
  uploadedBy!: string;

  @ManyToOne(() => ControlMeasure, (measure) => measure.evidence, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'measure_id' })
  measure!: ControlMeasure;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'uploaded_by' })
  uploader!: User;
}
