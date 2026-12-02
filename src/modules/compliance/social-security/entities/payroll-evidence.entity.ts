import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { Exclude, Expose } from 'class-transformer';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { PayrollEvidenceType } from '../types/payroll.types';

@Entity('social_security_payroll_evidence')
export class PayrollEvidence extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' })
  @Expose({ name: 'company_id' })
  companyId!: string;

  @Column({ type: 'date' })
  period!: string;

  @Column({
    name: 'evidence_type',
    type: 'enum',
    enum: PayrollEvidenceType,
    enumName: 'social_security_payroll_evidence_evidence_type_enum',
  })
  @Expose({ name: 'evidence_type' })
  evidenceType!: PayrollEvidenceType;

  @Column({ name: 'employee_id', type: 'uuid', nullable: true })
  @Expose({ name: 'employee_id' })
  employeeId!: string | null;

  @Column({ name: 'original_name', type: 'varchar', length: 255 })
  @Expose({ name: 'original_name' })
  originalName!: string;

  @Column({ name: 'storage_key', type: 'varchar', length: 500 })
  @Exclude()
  storageKey!: string;

  @Column({ name: 'mime_type', type: 'varchar', length: 100 })
  @Expose({ name: 'mime_type' })
  mimeType!: string;

  @Column({ name: 'size_bytes', type: 'int' })
  @Expose({ name: 'size_bytes' })
  sizeBytes!: number;

  @Column({ type: 'smallint' })
  version!: number;

  @Column({ name: 'is_current', type: 'boolean', default: true })
  @Expose({ name: 'is_current' })
  isCurrent!: boolean;

  @Column({ name: 'uploaded_by', type: 'uuid' })
  @Expose({ name: 'uploaded_by' })
  uploadedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(() => Employee, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'employee_id' })
  employee!: Employee | null;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'uploaded_by' })
  uploader!: User;
}
