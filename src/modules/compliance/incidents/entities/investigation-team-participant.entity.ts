import { BaseEntity } from '@common/utils/entities/base.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import {
  InvestigationParticipantRole,
  InvestigationParticipantSource,
} from '../types/work-event.types';
import { WorkEventInvestigation } from './work-event-investigation.entity';

@Entity('investigation_team_participants')
export class InvestigationTeamParticipant extends BaseEntity {
  @Column({ name: 'investigation_id', type: 'uuid' })
  investigationId!: string;

  @Column({ name: 'team_version', type: 'smallint' })
  teamVersion!: number;

  @Column({ type: 'enum', enum: InvestigationParticipantRole })
  role!: InvestigationParticipantRole;

  @Column({ type: 'enum', enum: InvestigationParticipantSource })
  source!: InvestigationParticipantSource;

  @Column({ name: 'employee_id', type: 'uuid', nullable: true })
  employeeId!: string | null;

  @Column({ name: 'full_name', type: 'varchar', length: 180 })
  fullName!: string;

  @Column({ name: 'role_title', type: 'varchar', length: 180 })
  roleTitle!: string;

  @Column({ type: 'varchar', length: 180, nullable: true })
  organization!: string | null;

  @Column({
    name: 'license_number',
    type: 'varchar',
    length: 120,
    nullable: true,
  })
  licenseNumber!: string | null;

  @Column({
    name: 'license_issued_by',
    type: 'varchar',
    length: 180,
    nullable: true,
  })
  licenseIssuedBy!: string | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @ManyToOne(
    () => WorkEventInvestigation,
    (investigation) => investigation.participants,
    {
      onDelete: 'CASCADE',
    },
  )
  @JoinColumn({ name: 'investigation_id' })
  investigation!: WorkEventInvestigation;

  @ManyToOne(() => Employee, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'employee_id' })
  employee!: Employee | null;
}
