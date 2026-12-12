import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { MedicalEvaluation } from '../../medical-evaluations/entities/medical-evaluation.entity';
import {
  MedicalActionType,
  MedicalRecommendationType,
  MedicalReferralType,
  MedicalRestrictionStatus,
} from '../medical-restriction.types';
import { MedicalRestrictionRevision } from './medical-restriction-revision.entity';

@Entity('sst_medical_restrictions')
export class MedicalRestriction extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ name: 'evaluation_id', type: 'uuid' }) evaluationId!: string;
  @Column({
    name: 'recommendation_type',
    type: 'enum',
    enum: MedicalRecommendationType,
  })
  recommendationType!: MedicalRecommendationType;
  @Column({ name: 'valid_until', type: 'date', nullable: true })
  validUntil!: string | null;
  @Column({ name: 'operational_instruction', type: 'text' })
  operationalInstruction!: string;
  @Column({ name: 'action_type', type: 'enum', enum: MedicalActionType })
  actionType!: MedicalActionType;
  @Column({ type: 'enum', enum: MedicalRestrictionStatus })
  status!: MedicalRestrictionStatus;
  @Column({
    name: 'responsible_name',
    type: 'varchar',
    length: 180,
    nullable: true,
  })
  responsibleName!: string | null;
  @Column({ name: 'due_on', type: 'date', nullable: true }) dueOn!:
    | string
    | null;
  @Column({ name: 'implemented_on', type: 'date', nullable: true })
  implementedOn!: string | null;
  @Column({ name: 'follow_up_on', type: 'date', nullable: true })
  followUpOn!: string | null;
  @Column({ type: 'text', nullable: true }) result!: string | null;
  @Column({ name: 'referral_type', type: 'enum', enum: MedicalReferralType })
  referralType!: MedicalReferralType;
  @Column({ name: 'referral_filed_on', type: 'date', nullable: true })
  referralFiledOn!: string | null;
  @Column({
    name: 'referral_reference',
    type: 'varchar',
    length: 180,
    nullable: true,
  })
  referralReference!: string | null;
  @Column({ type: 'smallint', default: 1 }) version!: number;
  @Column({ name: 'created_by', type: 'uuid' }) createdBy!: string;
  @Column({ name: 'updated_by', type: 'uuid' }) updatedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => MedicalEvaluation, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'evaluation_id' })
  evaluation!: MedicalEvaluation;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'updated_by' })
  updater!: User;
  @OneToMany(
    () => MedicalRestrictionRevision,
    (revision) => revision.restriction,
  )
  revisions!: MedicalRestrictionRevision[];
}
