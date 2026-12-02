import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToOne } from 'typeorm';

@Entity('legal_representatives')
export class LegalRepresentative extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid', unique: true })
  companyId!: string;

  @Column({ name: 'user_id', type: 'uuid', unique: true })
  userId!: string;

  @Column({ name: 'document_type', length: 10 })
  documentType!: string;

  @Column({ name: 'document_number', length: 30 })
  documentNumber!: string;

  @Column({ name: 'job_title', length: 120 })
  jobTitle!: string;

  @Column({ name: 'updated_by', type: 'uuid' })
  updatedBy!: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
}
