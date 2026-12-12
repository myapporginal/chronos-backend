import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { AnnualPlanActivity } from '@modules/compliance/annual-plan/entities/annual-plan-activity.entity';
import { SstTraining } from '@modules/compliance/trainings/entities/sst-training.entity';
import { EvidenceDocument } from '@modules/evidence/entities/evidence-document.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import {
  OccupationalMedicineActivityStatus,
  OccupationalMedicineActivityType,
  OccupationalMedicineSourceType,
} from '../occupational-medicine.types';

@Entity('occupational_medicine_activities')
export class OccupationalMedicineActivity extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ type: 'smallint' }) year!: number;
  @Column({
    name: 'activity_type',
    type: 'enum',
    enum: OccupationalMedicineActivityType,
  })
  activityType!: OccupationalMedicineActivityType;
  @Column({
    name: 'source_type',
    type: 'enum',
    enum: OccupationalMedicineSourceType,
  })
  sourceType!: OccupationalMedicineSourceType;
  @Column({ name: 'source_id', type: 'uuid' }) sourceId!: string;
  @Column({ name: 'source_label_snapshot', type: 'varchar', length: 300 })
  sourceLabelSnapshot!: string;
  @Column({ type: 'varchar', length: 180 }) title!: string;
  @Column({ type: 'varchar', length: 500 }) population!: string;
  @Column({ name: 'responsible_name', type: 'varchar', length: 180 })
  responsibleName!: string;
  @Column({ name: 'planned_on', type: 'date' }) plannedOn!: string;
  @Column({
    type: 'enum',
    enum: OccupationalMedicineActivityStatus,
    default: OccupationalMedicineActivityStatus.PLANNED,
  })
  status!: OccupationalMedicineActivityStatus;
  @Column({ name: 'executed_on', type: 'date', nullable: true })
  executedOn!: string | null;
  @Column({ type: 'text', nullable: true }) result!: string | null;
  @Column({ name: 'annual_plan_activity_id', type: 'uuid', nullable: true })
  annualPlanActivityId!: string | null;
  @Column({ name: 'training_id', type: 'uuid', nullable: true })
  trainingId!: string | null;
  @Column({ name: 'evidence_document_id', type: 'uuid', nullable: true })
  evidenceDocumentId!: string | null;
  @Column({ name: 'created_by', type: 'uuid' }) createdBy!: string;
  @Column({ name: 'updated_by', type: 'uuid' }) updatedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => AnnualPlanActivity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'annual_plan_activity_id' })
  annualPlanActivity!: AnnualPlanActivity | null;
  @ManyToOne(() => SstTraining, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'training_id' })
  training!: SstTraining | null;
  @ManyToOne(() => EvidenceDocument, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'evidence_document_id' })
  evidenceDocument!: EvidenceDocument | null;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'updated_by' })
  updater!: User;
}
