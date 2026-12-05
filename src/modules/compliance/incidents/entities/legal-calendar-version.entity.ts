import { BaseEntity } from '@common/utils/entities/base.entity';
import { Column, Entity, Unique } from 'typeorm';
import { HolidayPolicy } from '../types/work-event.types';

@Entity('legal_calendar_versions')
@Unique('UQ_legal_calendar_versions_code', ['code'])
export class LegalCalendarVersion extends BaseEntity {
  @Column({ type: 'varchar', length: 80 })
  code!: string;

  @Column({ name: 'country_code', type: 'char', length: 2, default: 'CO' })
  countryCode!: string;

  @Column({ type: 'varchar', length: 60, default: 'America/Bogota' })
  timezone!: string;

  @Column({ name: 'working_weekdays', type: 'jsonb' })
  workingWeekdays!: number[];

  @Column({ name: 'holiday_policy', type: 'enum', enum: HolidayPolicy })
  holidayPolicy!: HolidayPolicy;

  @Column({ name: 'source_title', type: 'varchar', length: 200 })
  sourceTitle!: string;

  @Column({ name: 'source_url', type: 'varchar', length: 500 })
  sourceUrl!: string;

  @Column({ name: 'effective_from', type: 'date' })
  effectiveFrom!: string;

  @Column({ name: 'effective_to', type: 'date', nullable: true })
  effectiveTo!: string | null;
}
