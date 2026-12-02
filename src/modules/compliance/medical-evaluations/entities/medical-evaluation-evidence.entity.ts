import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Exclude } from 'class-transformer';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { MedicalEvaluation } from './medical-evaluation.entity';

@Entity('sst_medical_evaluation_evidence')
export class MedicalEvaluationEvidence extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ name: 'evaluation_id', type: 'uuid' }) evaluationId!: string;
  @Column({ name: 'original_name', type: 'varchar', length: 255 })
  originalName!: string;
  @Column({ name: 'storage_key', type: 'varchar', length: 500 })
  @Exclude()
  storageKey!: string;
  @Column({ name: 'mime_type', type: 'varchar', length: 100 })
  mimeType!: string;
  @Column({ name: 'size_bytes', type: 'int' }) sizeBytes!: number;
  @Column({ type: 'smallint' }) version!: number;
  @Column({ name: 'is_current', type: 'boolean', default: true })
  isCurrent!: boolean;
  @Column({ name: 'uploaded_by', type: 'uuid' }) uploadedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => MedicalEvaluation, (evaluation) => evaluation.evidence, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'evaluation_id' })
  evaluation!: MedicalEvaluation;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'uploaded_by' })
  uploader!: User;
}
