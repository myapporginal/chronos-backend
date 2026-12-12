import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { MedicalRestriction } from './medical-restriction.entity';

@Entity('sst_medical_restriction_revisions')
export class MedicalRestrictionRevision extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ name: 'restriction_id', type: 'uuid' }) restrictionId!: string;
  @Column({ type: 'smallint' }) version!: number;
  @Column({ type: 'jsonb' }) snapshot!: Record<string, unknown>;
  @Column({ name: 'changed_by', type: 'uuid' }) changedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => MedicalRestriction, (restriction) => restriction.revisions, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'restriction_id' })
  restriction!: MedicalRestriction;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'changed_by' })
  changedByUser!: User;
}
