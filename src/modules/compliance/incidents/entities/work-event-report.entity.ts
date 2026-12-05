import { BaseEntity } from '@common/utils/entities/base.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { ReportRecipient } from '../types/work-event.types';
import { WorkEvent } from './work-event.entity';

@Entity('work_event_reports')
@Unique('UQ_work_event_reports_event_recipient', ['eventId', 'recipient'])
export class WorkEventReport extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ name: 'event_id', type: 'uuid' }) eventId!: string;
  @Column({ type: 'enum', enum: ReportRecipient })
  recipient!: ReportRecipient;
  @Column({ name: 'submitted_on', type: 'date', nullable: true })
  submittedOn!: string | null;
  @Column({
    name: 'filing_number',
    type: 'varchar',
    length: 120,
    nullable: true,
  })
  filingNumber!: string | null;
  @Column({ type: 'varchar', length: 80, nullable: true })
  channel!: string | null;
  @Column({ name: 'submitted_by', type: 'uuid', nullable: true })
  submittedBy!: string | null;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => WorkEvent, (event) => event.reports, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'event_id' })
  event!: WorkEvent;
}
