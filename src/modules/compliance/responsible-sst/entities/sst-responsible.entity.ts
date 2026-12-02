import { BaseEntity } from '@common/utils/entities/base.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Expose } from 'class-transformer';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { EducationLevel } from '../types/responsible-sst.types';

@Entity('sst_responsibles')
export class SstResponsible extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid', unique: true })
  @Expose({ name: 'company_id' })
  companyId!: string;

  @Column({ name: 'full_name', length: 160 })
  @Expose({ name: 'full_name' })
  fullName!: string;

  @Column({ name: 'document_type', length: 4 })
  @Expose({ name: 'document_type' })
  documentType!: string;

  @Column({ name: 'document_number', length: 30 })
  @Expose({ name: 'document_number' })
  documentNumber!: string;

  @Column({ name: 'education_level', type: 'enum', enum: EducationLevel })
  @Expose({ name: 'education_level' })
  educationLevel!: EducationLevel;

  @Column({ name: 'license_number', length: 80 })
  @Expose({ name: 'license_number' })
  licenseNumber!: string;

  @Column({ name: 'license_expires_at', type: 'date' })
  @Expose({ name: 'license_expires_at' })
  licenseExpiresAt!: string;

  @Column({ name: 'course_50_hours_completed_at', type: 'date' })
  @Expose({ name: 'course_50_hours_completed_at' })
  course50HoursCompletedAt!: string;

  @Column({ name: 'experience_months', type: 'smallint' })
  @Expose({ name: 'experience_months' })
  experienceMonths!: number;

  @Column({ name: 'designation_date', type: 'date' })
  @Expose({ name: 'designation_date' })
  designationDate!: string;

  @Column({ name: 'updated_by', type: 'uuid' })
  @Expose({ name: 'updated_by' })
  updatedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
}
