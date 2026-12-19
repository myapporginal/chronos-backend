import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  Unique,
} from 'typeorm';
import {
  StandardPreparationStatus,
  StandardResponsibilityPersonSnapshot,
  SelectedEvidenceSnapshot,
  StandardSelfAssessmentStatus,
} from '../types/compliance-cycle.types';
import { ComplianceCycle } from './compliance-cycle.entity';
import { StandardAssessmentHistory } from './standard-assessment-history.entity';

@Entity('standard_assessments')
@Unique('UQ_standard_assessments_cycle_code', ['cycleId', 'standardCode'])
export class StandardAssessment extends BaseEntity {
  @Column({ name: 'cycle_id', type: 'uuid' })
  cycleId!: string;

  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ name: 'standard_code', type: 'varchar', length: 16 })
  standardCode!: string;

  @Column({
    name: 'preparation_status',
    type: 'enum',
    enum: StandardPreparationStatus,
    default: StandardPreparationStatus.NOT_STARTED,
  })
  preparationStatus!: StandardPreparationStatus;

  @Column({
    name: 'self_assessment_status',
    type: 'enum',
    enum: StandardSelfAssessmentStatus,
    default: StandardSelfAssessmentStatus.NOT_EVALUATED,
  })
  selfAssessmentStatus!: StandardSelfAssessmentStatus;

  @Column({ type: 'text', nullable: true })
  observation!: string | null;

  @Column({ name: 'reviewed_by', type: 'uuid', nullable: true })
  reviewedBy!: string | null;

  @Column({ name: 'reviewed_at', type: 'timestamptz', nullable: true })
  reviewedAt!: Date | null;

  @Column({ name: 'updated_by', type: 'uuid' })
  updatedBy!: string;

  @Column({ type: 'int', default: 1 })
  version!: number;

  @Column({
    name: 'selected_evidence',
    type: 'jsonb',
    default: () => "'[]'::jsonb",
  })
  selectedEvidence!: SelectedEvidenceSnapshot[];

  @Column({ name: 'responsible_employee_id', type: 'uuid', nullable: true })
  responsibleEmployeeId!: string | null;

  @Column({
    name: 'responsible_name_snapshot',
    type: 'varchar',
    length: 201,
    nullable: true,
  })
  responsibleNameSnapshot!: string | null;

  @Column({
    name: 'responsibility_collaborators',
    type: 'jsonb',
    default: () => "'[]'::jsonb",
  })
  responsibilityCollaborators!: StandardResponsibilityPersonSnapshot[];

  @Column({
    name: 'responsibility_updated_at',
    type: 'timestamptz',
    nullable: true,
  })
  responsibilityUpdatedAt!: Date | null;

  @Column({ name: 'responsibility_updated_by', type: 'uuid', nullable: true })
  responsibilityUpdatedBy!: string | null;

  @ManyToOne(() => ComplianceCycle, (cycle) => cycle.assessments, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'cycle_id' })
  cycle!: ComplianceCycle;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'updated_by' })
  updater!: User;

  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'reviewed_by' })
  reviewer!: User | null;

  @ManyToOne(() => Employee, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'responsible_employee_id' })
  responsibleEmployee!: Employee | null;

  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'responsibility_updated_by' })
  responsibilityUpdater!: User | null;

  @OneToMany(() => StandardAssessmentHistory, (history) => history.assessment)
  history!: StandardAssessmentHistory[];
}
