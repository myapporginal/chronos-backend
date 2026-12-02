import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { AnnualPlanStatus } from '../types/annual-plan.types';
import { AnnualPlanAcceptance } from './annual-plan-acceptance.entity';
import { AnnualPlanActivity } from './annual-plan-activity.entity';

@Entity('sst_annual_plans')
export class AnnualPlan extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' })
  companyId!: string;

  @Column({ type: 'smallint' })
  year!: number;

  @Column({ name: 'general_objective', type: 'text' })
  generalObjective!: string;

  @Column({ name: 'general_goal', type: 'text' })
  generalGoal!: string;

  @Column({ name: 'current_version', type: 'smallint', default: 1 })
  currentVersion!: number;

  @Column({
    type: 'enum',
    enum: AnnualPlanStatus,
    default: AnnualPlanStatus.DRAFT,
  })
  status!: AnnualPlanStatus;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @Column({ name: 'updated_by', type: 'uuid' })
  updatedBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'updated_by' })
  updater!: User;

  @OneToMany(() => AnnualPlanActivity, (activity) => activity.plan)
  activities!: AnnualPlanActivity[];

  @OneToMany(() => AnnualPlanAcceptance, (acceptance) => acceptance.plan)
  acceptances!: AnnualPlanAcceptance[];
}
