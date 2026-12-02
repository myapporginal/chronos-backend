import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { SstResponsible } from '@modules/compliance/responsible-sst/entities/sst-responsible.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { RiskMatrix } from './risk-matrix.entity';

@Entity('risk_matrix_versions')
export class RiskMatrixVersion extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ name: 'matrix_id', type: 'uuid' }) matrixId!: string;
  @Column({ type: 'smallint' }) version!: number;
  @Column({ name: 'assessment_count', type: 'int' }) assessmentCount!: number;
  @Column({ name: 'technical_responsible_id', type: 'uuid' })
  technicalResponsibleId!: string;
  @Column({ name: 'approved_by', type: 'uuid' }) approvedBy!: string;
  @Column({ name: 'approved_at', type: 'timestamptz' }) approvedAt!: Date;
  @Column({ name: 'declaration_version', length: 50 })
  declarationVersion!: string;
  @Column({ name: 'declaration_text', type: 'text' }) declarationText!: string;
  @Column({ type: 'text', nullable: true }) note!: string | null;
  @Column({ type: 'jsonb' }) snapshot!: Record<string, unknown>;
  @Column({ name: 'snapshot_hash', type: 'char', length: 64 })
  snapshotHash!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(() => RiskMatrix, (matrix) => matrix.versions, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'matrix_id' })
  matrix!: RiskMatrix;

  @ManyToOne(() => SstResponsible, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'technical_responsible_id' })
  technicalResponsible!: SstResponsible;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'approved_by' })
  approvingUser!: User;
}
