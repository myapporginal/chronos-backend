import { BaseEntity } from '@common/utils/entities/base.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { RolePermission } from '../role-permissions/role-permission.entity';
import { User } from '../users/user.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { SYSTEM_ROLE_IDS } from './system-role.catalog';

export const RoleEnum = SYSTEM_ROLE_IDS;

export type RoleEnum = (typeof RoleEnum)[keyof typeof RoleEnum];

@Entity('roles')
export class Role extends BaseEntity {
  @Column({ name: 'company_id', nullable: true, type: 'uuid' })
  companyId!: string | null;

  @Column({ length: 255 })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;

  @OneToMany(() => RolePermission, (rolePermission) => rolePermission.role)
  rolePermissions!: RolePermission[];

  @ManyToOne(() => Company, (company) => company.roles, {
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  })
  @JoinColumn({ name: 'company_id' })
  company!: Company;

  @OneToMany(() => User, (user) => user.role)
  users!: User[];
}
