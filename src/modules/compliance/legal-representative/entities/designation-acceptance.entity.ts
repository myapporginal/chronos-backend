import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { SstResponsible } from '../../responsible-sst/entities/sst-responsible.entity';
import { LegalRepresentative } from './legal-representative.entity';

export interface DesignationSnapshot {
  company: { name: string; nit: string; city: string; department: string };
  responsible: {
    full_name: string;
    document_type: string;
    document_number: string;
    designation_date: string;
  };
  representative: {
    full_name: string;
    document_type: string;
    document_number: string;
    job_title: string;
  };
}

@Entity('sst_designation_acceptances')
export class DesignationAcceptance extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ name: 'responsible_id', type: 'uuid' })
  responsibleId!: string;

  @Column({ name: 'representative_id', type: 'uuid' })
  representativeId!: string;

  @Column({ name: 'accepted_by', type: 'uuid' })
  acceptedBy!: string;

  @Column({ name: 'accepted_at', type: 'timestamptz' })
  acceptedAt!: Date;

  @Column({ name: 'declaration_version', length: 50 })
  declarationVersion!: string;

  @Column({ name: 'declaration_text', type: 'text' })
  declarationText!: string;

  @Column({ name: 'snapshot', type: 'jsonb' })
  snapshot!: DesignationSnapshot;

  @Column({ name: 'snapshot_hash', length: 64 })
  snapshotHash!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(() => SstResponsible, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'responsible_id' })
  responsible!: SstResponsible;

  @ManyToOne(() => LegalRepresentative, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'representative_id' })
  representative!: LegalRepresentative;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'accepted_by' })
  acceptingUser!: User;
}
