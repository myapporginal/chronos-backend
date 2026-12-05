import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { CoexistenceReportCadence } from '../coexistence.types';
import { CoexistencePeriod } from './coexistence-period.entity';

@Entity('coexistence_aggregate_reports')
@Unique('UQ_coexistence_report_period_cadence_year_quarter', [
  'periodId',
  'cadence',
  'year',
  'quarter',
])
export class CoexistenceAggregateReport extends BaseEntity {
  @Column({ name: 'period_id', type: 'uuid' })
  periodId!: string;

  @Column({ type: 'enum', enum: CoexistenceReportCadence })
  cadence!: CoexistenceReportCadence;

  @Column({ type: 'smallint' })
  year!: number;

  @Column({ type: 'smallint', nullable: true })
  quarter!: number | null;

  @Column({ name: 'period_from', type: 'date' })
  periodFrom!: string;

  @Column({ name: 'period_to', type: 'date' })
  periodTo!: string;

  @Column({ name: 'issued_on', type: 'date' })
  issuedOn!: string;

  @Column({ name: 'ordinary_meetings', type: 'integer' })
  ordinaryMeetings!: number;

  @Column({ name: 'extraordinary_meetings', type: 'integer' })
  extraordinaryMeetings!: number;

  @Column({ name: 'processes_received', type: 'integer' })
  processesReceived!: number;

  @Column({ name: 'processes_closed', type: 'integer' })
  processesClosed!: number;

  @Column({ name: 'processes_referred', type: 'integer' })
  processesReferred!: number;

  @Column({ name: 'processes_open_at_close', type: 'integer' })
  processesOpenAtClose!: number;

  @Column({ name: 'processes_over_65_days', type: 'integer' })
  processesOver65Days!: number;

  @Column({ name: 'institutional_recommendations', type: 'text' })
  institutionalRecommendations!: string;

  @Column({ name: 'privacy_attested', type: 'boolean' })
  privacyAttested!: boolean;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @ManyToOne(() => CoexistencePeriod, (period) => period.reports, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'period_id' })
  period!: CoexistencePeriod;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
}
