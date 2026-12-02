import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Exclude } from 'class-transformer';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { RiskMatrix } from './risk-matrix.entity';

@Entity('risk_matrix_arl_evidence')
export class RiskMatrixArlEvidence extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ name: 'matrix_id', type: 'uuid' }) matrixId!: string;
  @Column({ name: 'matrix_version', type: 'smallint' }) matrixVersion!: number;
  @Column({ name: 'original_name', length: 255 }) originalName!: string;
  @Column({ name: 'storage_key', length: 500 })
  @Exclude()
  storageKey!: string;
  @Column({ name: 'mime_type', length: 100 }) mimeType!: string;
  @Column({ name: 'size_bytes', type: 'int' }) sizeBytes!: number;
  @Column({ name: 'file_version', type: 'smallint' }) fileVersion!: number;
  @Column({ name: 'is_current', default: true }) isCurrent!: boolean;
  @Column({ name: 'visit_date', type: 'date' }) visitDate!: string;
  @Column({ type: 'text', nullable: true }) notes!: string | null;
  @Column({ name: 'uploaded_by', type: 'uuid' }) uploadedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => RiskMatrix, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'matrix_id' })
  matrix!: RiskMatrix;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'uploaded_by' })
  uploader!: User;
}
