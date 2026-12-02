import { BaseEntity } from '@common/utils/entities/base.entity';
import { User } from '@modules/access-control/users/user.entity';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { SstTraining } from './sst-training.entity';

@Entity('sst_training_attendance_links')
export class TrainingAttendanceLink extends BaseEntity {
  @Column({ name: 'training_id', type: 'uuid' })
  trainingId!: string;

  @Column({ name: 'token_hash', type: 'char', length: 64, unique: true })
  tokenHash!: string;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt!: Date | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @ManyToOne(() => SstTraining, (training) => training.attendanceLinks, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'training_id' })
  training!: SstTraining;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator!: User;
}
