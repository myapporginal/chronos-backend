import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { MatrixParticipantRole } from '../types/risk-matrix-assurance.types';
import { RiskMatrix } from './risk-matrix.entity';

@Entity('risk_matrix_participants')
export class RiskMatrixParticipant extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ name: 'matrix_id', type: 'uuid' }) matrixId!: string;
  @Column({ name: 'matrix_version', type: 'smallint' }) matrixVersion!: number;
  @Column({ name: 'employee_id', type: 'uuid', nullable: true })
  employeeId!: string | null;
  @Column({ name: 'participant_name', length: 180 }) participantName!: string;
  @Column({ type: 'enum', enum: MatrixParticipantRole })
  role!: MatrixParticipantRole;
  @Column({ name: 'participated_at', type: 'date' }) participatedAt!: string;
  @Column({ type: 'text', nullable: true }) contribution!: string | null;
  @Column({ name: 'created_by', type: 'uuid' }) createdBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => RiskMatrix, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'matrix_id' })
  matrix!: RiskMatrix;
  @ManyToOne(() => Employee, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'employee_id' })
  employee!: Employee | null;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
}
