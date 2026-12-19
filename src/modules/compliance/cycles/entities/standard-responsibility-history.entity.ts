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
import { StandardResponsibilityPersonSnapshot } from '../types/compliance-cycle.types';
import { ComplianceCycle } from './compliance-cycle.entity';
import { StandardAssessment } from './standard-assessment.entity';

@Entity('standard_responsibility_history')
export class StandardResponsibilityHistory {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ name: 'assessment_id', type: 'uuid' })
  assessmentId!: string;

  @Column({ name: 'cycle_id', type: 'uuid' })
  cycleId!: string;

  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ name: 'standard_code', type: 'varchar', length: 16 })
  standardCode!: string;

  @Column({
    name: 'previous_primary_employee_id',
    type: 'uuid',
    nullable: true,
  })
  previousPrimaryEmployeeId!: string | null;

  @Column({
    name: 'previous_primary_name',
    type: 'varchar',
    length: 201,
    nullable: true,
  })
  previousPrimaryName!: string | null;

  @Column({ name: 'new_primary_employee_id', type: 'uuid' })
  newPrimaryEmployeeId!: string;

  @Column({ name: 'new_primary_name', type: 'varchar', length: 201 })
  newPrimaryName!: string;

  @Column({
    name: 'previous_collaborators',
    type: 'jsonb',
    default: () => "'[]'::jsonb",
  })
  previousCollaborators!: StandardResponsibilityPersonSnapshot[];

  @Column({
    name: 'new_collaborators',
    type: 'jsonb',
    default: () => "'[]'::jsonb",
  })
  newCollaborators!: StandardResponsibilityPersonSnapshot[];

  @Column({ name: 'changed_by', type: 'uuid' })
  changedBy!: string;

  @CreateDateColumn({ name: 'changed_at', type: 'timestamptz' })
  changedAt!: Date;

  @ManyToOne(() => StandardAssessment, { onDelete: 'CASCADE' })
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
