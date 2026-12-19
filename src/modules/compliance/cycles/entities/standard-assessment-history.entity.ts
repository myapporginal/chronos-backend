import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import {
  StandardPreparationStatus,
  SelectedEvidenceSnapshot,
  StandardSelfAssessmentStatus,
} from '../types/compliance-cycle.types';
import { ComplianceCycle } from './compliance-cycle.entity';
import { StandardAssessment } from './standard-assessment.entity';

@Entity('standard_assessment_history')
export class StandardAssessmentHistory {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ name: 'assessment_id', type: 'uuid' }) assessmentId!: string;
  @Column({ name: 'cycle_id', type: 'uuid' }) cycleId!: string;
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ name: 'standard_code', type: 'varchar', length: 16 })
  standardCode!: string;

  @Column({
    name: 'previous_preparation_status',
    type: 'enum',
    enum: StandardPreparationStatus,
  })
  previousPreparationStatus!: StandardPreparationStatus;

  @Column({
    name: 'new_preparation_status',
    type: 'enum',
    enum: StandardPreparationStatus,
  })
  newPreparationStatus!: StandardPreparationStatus;

  @Column({
    name: 'previous_self_assessment_status',
    type: 'enum',
    enum: StandardSelfAssessmentStatus,
  })
  previousSelfAssessmentStatus!: StandardSelfAssessmentStatus;

  @Column({
    name: 'new_self_assessment_status',
    type: 'enum',
    enum: StandardSelfAssessmentStatus,
  })
  newSelfAssessmentStatus!: StandardSelfAssessmentStatus;

  @Column({ name: 'previous_observation', type: 'text', nullable: true })
  previousObservation!: string | null;

  @Column({ name: 'new_observation', type: 'text', nullable: true })
  newObservation!: string | null;

  @Column({
    name: 'previous_selected_evidence',
    type: 'jsonb',
    default: () => "'[]'::jsonb",
  })
  previousSelectedEvidence!: SelectedEvidenceSnapshot[];

  @Column({
    name: 'new_selected_evidence',
    type: 'jsonb',
    default: () => "'[]'::jsonb",
  })
  newSelectedEvidence!: SelectedEvidenceSnapshot[];

  @Column({ name: 'changed_by', type: 'uuid' }) changedBy!: string;

  @CreateDateColumn({ name: 'changed_at', type: 'timestamptz' })
  changedAt!: Date;

  @ManyToOne(() => StandardAssessment, (assessment) => assessment.history, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'assessment_id' })
  assessment!: StandardAssessment;

  @ManyToOne(() => ComplianceCycle, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cycle_id' })
  cycle!: ComplianceCycle;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'changed_by' })
  actor!: User;
}
