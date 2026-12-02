import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { MatrixReviewTriggerType } from '../types/risk-matrix-assurance.types';
import { RiskMatrix } from './risk-matrix.entity';

@Entity('risk_matrix_review_triggers')
export class RiskMatrixReviewTrigger extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ name: 'matrix_id', type: 'uuid' }) matrixId!: string;
  @Column({ name: 'matrix_version', type: 'smallint' }) matrixVersion!: number;
  @Column({ type: 'enum', enum: MatrixReviewTriggerType })
  type!: MatrixReviewTriggerType;
  @Column({ type: 'text' }) description!: string;
  @Column({ name: 'detected_at', type: 'date' }) detectedAt!: string;
  @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
  resolvedAt!: Date | null;
  @Column({ name: 'resolved_by_version', type: 'smallint', nullable: true })
  resolvedByVersion!: number | null;
  @Column({ name: 'created_by', type: 'uuid' }) createdBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => RiskMatrix, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'matrix_id' })
  matrix!: RiskMatrix;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
}
