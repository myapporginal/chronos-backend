import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { PpeMatrixEntry } from './ppe-matrix-entry.entity';

@Entity('ppe_matrix_revisions')
export class PpeMatrixRevision extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ name: 'matrix_entry_id', type: 'uuid' }) matrixEntryId!: string;
  @Column({ type: 'smallint' }) revision!: number;
  @Column({ name: 'change_reason', type: 'varchar', length: 500 })
  changeReason!: string;
  @Column({ type: 'jsonb' }) snapshot!: Record<string, unknown>;
  @Column({ name: 'changed_by', type: 'uuid' }) changedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => PpeMatrixEntry, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'matrix_entry_id' })
  entry!: PpeMatrixEntry;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'changed_by' })
  actor!: User;
}
