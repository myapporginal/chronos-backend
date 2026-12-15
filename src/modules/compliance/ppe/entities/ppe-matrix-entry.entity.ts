import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { SstTraining } from '@modules/compliance/trainings/entities/sst-training.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Position } from '@modules/organization-structure/positions/position.entity';
import { RiskAssessment } from '@modules/risk-management/risk-assessment/risk-assessment.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { PpeItem } from './ppe-item.entity';

@Entity('ppe_matrix_entries')
export class PpeMatrixEntry extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ type: 'smallint' }) year!: number;
  @Column({ name: 'position_id', type: 'uuid' }) positionId!: string;
  @Column({ name: 'risk_assessment_id', type: 'uuid' })
  riskAssessmentId!: string;
  @Column({ name: 'ppe_item_id', type: 'uuid' }) ppeItemId!: string;
  @Column({ name: 'training_id', type: 'uuid', nullable: true })
  trainingId!: string | null;
  @Column({ type: 'smallint', default: 1 }) quantity!: number;
  @Column({
    name: 'size_guidance',
    type: 'varchar',
    length: 240,
    nullable: true,
  })
  sizeGuidance!: string | null;
  @Column({ name: 'usage_instructions', type: 'text' })
  usageInstructions!: string;
  @Column({ name: 'is_active', default: true }) isActive!: boolean;
  @Column({ type: 'smallint', default: 1 }) revision!: number;
  @Column({ name: 'created_by', type: 'uuid' }) createdBy!: string;
  @Column({ name: 'updated_by', type: 'uuid' }) updatedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => Position, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'position_id' })
  position!: Position;
  @ManyToOne(() => RiskAssessment, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'risk_assessment_id' })
  riskAssessment!: RiskAssessment;
  @ManyToOne(() => PpeItem, (item) => item.matrixEntries, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'ppe_item_id' })
  item!: PpeItem;
  @ManyToOne(() => SstTraining, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'training_id' })
  training!: SstTraining | null;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'updated_by' })
  updater!: User;
}
