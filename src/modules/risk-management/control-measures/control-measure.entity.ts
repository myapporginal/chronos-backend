import { BaseEntity } from '@common/utils/entities/base.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { ControlHierarchyLevel, ControlStatus } from '../common/utils/enums';
import { RiskAssessment } from '../risk-assessment/risk-assessment.entity';
import { User } from '@modules/access-control/users/user.entity';
import { OneToMany } from 'typeorm';
import { ControlMeasureEvidence } from './control-measure-evidence.entity';

@Entity('control_measures')
export class ControlMeasure extends BaseEntity {
  @Column({ name: 'risk_assessment_id', type: 'uuid' })
  riskAssessmentId!: string;

  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ name: 'responsible_id', type: 'uuid', nullable: true })
  responsibleId!: string | null;

  @Column({ name: 'responsible_employee_id', type: 'uuid', nullable: true })
  responsibleEmployeeId!: string | null;

  @Column({
    name: 'responsible_name',
    type: 'varchar',
    length: 180,
    nullable: true,
  })
  responsibleName!: string | null;

  @Column({
    name: 'hierarchy_level',
    type: 'enum',
    enum: ControlHierarchyLevel,
  })
  hierarchyLevel!: ControlHierarchyLevel;

  @Column({ type: 'text' })
  description!: string;

  @Column({ name: 'due_date', type: 'date' })
  dueDate!: string;

  @Column({ name: 'completion_date', type: 'date', nullable: true })
  completionDate!: string | null;

  @Column({
    type: 'enum',
    enum: ControlStatus,
    default: ControlStatus.PENDING,
  })
  status!: ControlStatus;

  // 1–5: effectiveness rating for audits
  @Column({ name: 'effectiveness_rating', type: 'smallint', nullable: true })
  effectivenessRating!: number | null;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy!: string | null;

  @Column({ name: 'updated_by', type: 'uuid', nullable: true })
  updatedBy!: string | null;

  // Relaciones
  @ManyToOne(() => RiskAssessment, (ra) => ra.controlMeasures, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'risk_assessment_id' })
  riskAssessment!: RiskAssessment;

  @ManyToOne(() => User, (u) => u.controlMeasures, {
    onDelete: 'RESTRICT',
    nullable: true,
  })
  @JoinColumn({ name: 'responsible_id' })
  responsible!: User | null;

  @ManyToOne(() => Employee, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'responsible_employee_id' })
  responsibleEmployee!: Employee | null;

  @OneToMany(() => ControlMeasureEvidence, (evidence) => evidence.measure)
  evidence!: ControlMeasureEvidence[];
}
