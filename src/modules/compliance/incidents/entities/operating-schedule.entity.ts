import { BaseEntity } from '@common/utils/entities/base.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { WorkCenter } from '@modules/organization-structure/work-centers/work-center.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';

@Entity('operating_schedules')
export class OperatingSchedule extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ name: 'work_center_id', type: 'uuid', nullable: true })
  workCenterId!: string | null;

  @Column({ type: 'varchar', length: 60, default: 'America/Bogota' })
  timezone!: string;

  @Column({ name: 'working_weekdays', type: 'jsonb' })
  workingWeekdays!: number[];

  @Column({ name: 'starts_at', type: 'time' })
  startsAt!: string;

  @Column({ name: 'ends_at', type: 'time' })
  endsAt!: string;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @Column({ name: 'updated_by', type: 'uuid' })
  updatedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(() => WorkCenter, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'work_center_id' })
  workCenter!: WorkCenter | null;
}
