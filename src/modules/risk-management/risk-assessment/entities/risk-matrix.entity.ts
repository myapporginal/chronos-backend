import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import type { RiskMatrixStatus } from '../services/risk-matrix-workflow-policy';
import { RiskMatrixVersion } from './risk-matrix-version.entity';

@Entity('risk_matrices')
export class RiskMatrix extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid', unique: true })
  companyId!: string;

  @Column({ name: 'current_version', type: 'smallint', default: 1 })
  currentVersion!: number;

  @Column({
    type: 'enum',
    enum: ['draft', 'approved'],
    default: 'draft',
  })
  status!: RiskMatrixStatus;

  @Column({ name: 'updated_by', type: 'uuid' })
  updatedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'updated_by' })
  updater!: User;

  @OneToMany(() => RiskMatrixVersion, (version) => version.matrix)
  versions!: RiskMatrixVersion[];
}
