import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { EvidenceVersionView } from '@modules/evidence/types/evidence.types';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import {
  MedicalAptitude,
  MedicalEvaluationType,
  MedicalProviderQualification,
} from '../types/medical-evaluation.types';
import { MedicalEvaluationRevision } from './medical-evaluation-revision.entity';

@Entity('sst_medical_evaluations')
export class MedicalEvaluation extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ name: 'employee_id', type: 'uuid' }) employeeId!: string;
  @Column({ type: 'enum', enum: MedicalEvaluationType })
  type!: MedicalEvaluationType;
  @Column({ name: 'evaluation_date', type: 'date' }) evaluationDate!: string;
  @Column({ name: 'provider_name', type: 'varchar', length: 180 })
  providerName!: string;
  @Column({ name: 'provider_license', type: 'varchar', length: 80 })
  providerLicense!: string;
  @Column({
    name: 'provider_qualification',
    type: 'enum',
    enum: MedicalProviderQualification,
  })
  providerQualification!: MedicalProviderQualification;
  @Column({
    name: 'provider_department',
    type: 'varchar',
    length: 80,
    nullable: true,
  })
  providerDepartment!: string | null;
  @Column({
    name: 'provider_experience_months',
    type: 'smallint',
    nullable: true,
  })
  providerExperienceMonths!: number | null;
  @Column({
    name: 'provider_health_authority_registration',
    type: 'varchar',
    length: 120,
    nullable: true,
  })
  providerHealthAuthorityRegistration!: string | null;
  @Column({ type: 'enum', enum: MedicalAptitude }) aptitude!: MedicalAptitude;
  @Column({ type: 'text', nullable: true }) recommendations!: string | null;
  @Column({ type: 'text', nullable: true }) restrictions!: string | null;
  @Column({ name: 'next_evaluation_date', type: 'date', nullable: true })
  nextEvaluationDate!: string | null;
  @Column({ type: 'smallint', default: 1 }) version!: number;
  @Column({ name: 'created_by', type: 'uuid' }) createdBy!: string;
  @Column({ name: 'updated_by', type: 'uuid' }) updatedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => Employee, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'employee_id' })
  employee!: Employee;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'updated_by' })
  updater!: User;
  evidence!: EvidenceVersionView[];
  @OneToMany(() => MedicalEvaluationRevision, (revision) => revision.evaluation)
  revisions!: MedicalEvaluationRevision[];
}
