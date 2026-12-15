import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Employee } from '@modules/organization-structure/employees/employee.entity';
import { Company } from '@modules/organization-structure/companies/companies.entity';
import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { PpeDeliveryItem } from './ppe-delivery-item.entity';

@Entity('ppe_deliveries')
export class PpeDelivery extends BaseEntity {
  @Column({ name: 'company_id', type: 'uuid' }) companyId!: string;
  @Column({ type: 'smallint' }) year!: number;
  @Column({ name: 'employee_id', type: 'uuid' }) employeeId!: string;
  @Column({ name: 'delivered_on', type: 'date' }) deliveredOn!: string;
  @Column({ name: 'delivered_by_name', type: 'varchar', length: 180 })
  deliveredByName!: string;
  @Column({ name: 'accepted_at', type: 'timestamptz' }) acceptedAt!: Date;
  @Column({ name: 'accepted_by_name', type: 'varchar', length: 220 })
  acceptedByName!: string;
  @Column({ name: 'acceptance_statement', type: 'varchar', length: 500 })
  acceptanceStatement!: string;
  @Column({ name: 'created_by', type: 'uuid' }) createdBy!: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company!: Company;
  @ManyToOne(() => Employee, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'employee_id' })
  employee!: Employee;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
  @OneToMany(() => PpeDeliveryItem, (item) => item.delivery)
  items!: PpeDeliveryItem[];
}
