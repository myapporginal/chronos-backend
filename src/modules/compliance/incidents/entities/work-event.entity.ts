import { BaseEntity } from '@common/utils/entities/base.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { WorkArea } from '@modules/organization-structure/work-areas/work-area.entity';
import { WorkCenter } from '@modules/organization-structure/work-centers/work-center.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Hazard } from '@modules/risk-management/hazards/hazard.entity';
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
} from 'typeorm';
import { AccidentSeverity, WorkEventType } from '../types/work-event.types';
import { LegalCalendarVersion } from './legal-calendar-version.entity';
import { WorkEventReport } from './work-event-report.entity';
import { WorkEventInvestigation } from './work-event-investigation.entity';

@Entity('work_events')
export class WorkEvent extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ name: 'employee_id', type: 'uuid' }) employeeId!: string;
  @Column({ name: 'work_center_id', type: 'uuid' }) workCenterId!: string;
  @Column({ name: 'work_area_id', type: 'uuid', nullable: true })
  workAreaId!: string | null;
  @Column({ name: 'hazard_id', type: 'uuid', nullable: true })
  hazardId!: string | null;

  @Column({ type: 'enum', enum: WorkEventType }) type!: WorkEventType;
  @Column({
    name: 'accident_severity',
    type: 'enum',
    enum: AccidentSeverity,
    nullable: true,
  })
  accidentSeverity!: AccidentSeverity | null;
  @Column({ name: 'occurred_on', type: 'date', nullable: true })
  occurredOn!: string | null;
  @Column({ name: 'occurred_time', type: 'time', nullable: true })
  occurredTime!: string | null;
  @Column({ name: 'diagnosis_received_on', type: 'date', nullable: true })
  diagnosisReceivedOn!: string | null;
  @Column({
    name: 'diagnosis_issuer',
    type: 'varchar',
    length: 160,
    nullable: true,
  })
  diagnosisIssuer!: string | null;
  @Column({
    name: 'diagnosis_reference',
    type: 'varchar',
    length: 160,
    nullable: true,
  })
  diagnosisReference!: string | null;
  @Column({ name: 'factual_summary', type: 'varchar', length: 1000 })
  factualSummary!: string;
  @Column({ type: 'varchar', length: 300, nullable: true })
  mechanism!: string | null;

  @Column({ name: 'legal_calendar_version_id', type: 'uuid' })
  legalCalendarVersionId!: string;
  @Column({ name: 'report_due_on', type: 'date', nullable: true })
  reportDueOn!: string | null;
  @Column({ name: 'investigation_due_on', type: 'date' })
  investigationDueOn!: string;
  @Column({
    name: 'operating_schedule_snapshot',
    type: 'jsonb',
    nullable: true,
  })
  operatingScheduleSnapshot!: Record<string, unknown> | null;
  @Column({ name: 'created_by', type: 'uuid' }) createdBy!: string;
  @Column({ name: 'updated_by', type: 'uuid' }) updatedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => Employee, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'employee_id' })
  employee!: Employee;
  @ManyToOne(() => WorkCenter, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'work_center_id' })
  workCenter!: WorkCenter;
  @ManyToOne(() => WorkArea, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'work_area_id' })
  workArea!: WorkArea | null;
  @ManyToOne(() => Hazard, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'hazard_id' })
  hazard!: Hazard | null;
  @ManyToOne(() => LegalCalendarVersion, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'legal_calendar_version_id' })
  legalCalendarVersion!: LegalCalendarVersion;
  @OneToMany(() => WorkEventReport, (report) => report.event)
  reports!: WorkEventReport[];

  @OneToOne(
    () => WorkEventInvestigation,
    (investigation) => investigation.event,
  )
  investigation!: WorkEventInvestigation | null;
}
