import { DocumentType } from '@modules/access-control/common/utils/enums';
import {
  Column,
  JoinColumn,
  ManyToOne,
  Entity,
  OneToOne,
  Index,
} from 'typeorm';
import { Position } from '../positions/position.entity';
import { BaseEntity } from '@common/utils/entities/base.entity';
import { WorkCenter } from '../work-centers/work-center.entity';
import { Expose } from 'class-transformer';
import { User } from '@modules/access-control/users/user.entity';
import {
  AffiliationStatus,
  evaluateAffiliation,
  WorkerType,
} from './employee-affiliation';
import { EmployeeEducationLevel, ReportedSex } from './employee-demographics';

@Entity('employees')
@Index('uq_employees_company_document', { synchronize: false })
@Index('idx_employees_company_active', { synchronize: false })
export class Employee extends BaseEntity {
  // Derived from the work center and protected by the database write trigger.
  @Column({
    name: 'company_id',
    type: 'uuid',
    select: false,
    insert: false,
    update: false,
  })
  companyId!: string;

  @Column({ name: 'work_center_id', type: 'uuid' })
  @Expose({ name: 'work_center_id' })
  workCenterId!: string;

  @Column({ name: 'position_id', type: 'uuid', nullable: true })
  @Expose({ name: 'position_id' })
  positionId!: string | null;

  // Not all employees have a user account
  @Column({ name: 'user_id', nullable: true, type: 'uuid' })
  @Expose({ name: 'user_id' })
  userId!: string | null;

  @Column({ name: 'first_name', length: 100 })
  @Expose({ name: 'first_name' })
  firstName!: string;

  @Expose({ name: 'last_name' })
  @Column({ name: 'last_name', length: 100 })
  lastName!: string;

  @Column({ name: 'document_type', type: 'enum', enum: DocumentType })
  @Expose({ name: 'document_type' })
  documentType!: string;

  @Column({ name: 'document_number', length: 20 })
  @Expose({ name: 'document_number' })
  documentNumber!: string;

  @Column({ name: 'worker_type', type: 'enum', enum: WorkerType })
  @Expose({ name: 'worker_type' })
  workerType!: WorkerType;

  @Column({ type: 'varchar', length: 255, nullable: true })
  email!: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  phone!: string | null;

  @Column({ name: 'entry_date', type: 'date' })
  @Expose({ name: 'entry_date' })
  entryDate!: string;

  @Column({ name: 'exit_date', type: 'date', nullable: true })
  @Expose({ name: 'exit_date' })
  exitDate!: string | null;

  @Column({ name: 'birth_date', type: 'date', nullable: true })
  @Expose({ name: 'birth_date' })
  birthDate!: string | null;

  @Column({
    name: 'reported_sex',
    type: 'enum',
    enum: ReportedSex,
    nullable: true,
  })
  @Expose({ name: 'reported_sex' })
  reportedSex!: ReportedSex | null;

  @Column({
    name: 'education_level',
    type: 'enum',
    enum: EmployeeEducationLevel,
    nullable: true,
  })
  @Expose({ name: 'education_level' })
  educationLevel!: EmployeeEducationLevel | null;

  @Column({ name: 'eps_name', type: 'varchar', length: 120, nullable: true })
  @Expose({ name: 'eps_name' })
  epsName!: string | null;

  @Column({ name: 'afp_name', type: 'varchar', length: 120, nullable: true })
  @Expose({ name: 'afp_name' })
  afpName!: string | null;

  @Column({ name: 'arl_name', type: 'varchar', length: 120, nullable: true })
  @Expose({ name: 'arl_name' })
  arlName!: string | null;

  @Column({ name: 'affiliation_checked_at', type: 'date', nullable: true })
  @Expose({ name: 'affiliation_checked_at' })
  affiliationCheckedAt!: string | null;

  @Column({ name: 'is_active', default: true })
  @Expose({ name: 'is_active' })
  isActive!: boolean;

  @Expose({ name: 'affiliation_status' })
  get affiliationStatus(): AffiliationStatus {
    return this.affiliationEvaluation.status;
  }

  @Expose({ name: 'missing_affiliation_fields' })
  get missingAffiliationFields(): string[] {
    return this.affiliationEvaluation.missingFields;
  }

  private get affiliationEvaluation() {
    return evaluateAffiliation({
      epsName: this.epsName,
      afpName: this.afpName,
      arlName: this.arlName,
      affiliationCheckedAt: this.affiliationCheckedAt,
    });
  }

  // Relations
  @ManyToOne(() => WorkCenter, (workCenter) => workCenter.employees, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'work_center_id' })
  @Expose({ name: 'work_center' })
  workCenter!: WorkCenter;

  @ManyToOne(() => Position, (position) => position.employees, {
    onDelete: 'SET NULL',
    nullable: true,
  })
  @JoinColumn({ name: 'position_id' })
  @Expose({ name: 'position' })
  position!: Position | null;

  @OneToOne(() => User, (user) => user.employee, {
    onDelete: 'SET NULL',
    nullable: true,
  })
  @JoinColumn({ name: 'user_id' })
  @Expose({ name: 'user' })
  user!: User | null;
}
