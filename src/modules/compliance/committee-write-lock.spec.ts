import {
  Column,
  DataSource,
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryColumn,
} from 'typeorm';
import { committeeWriteLock } from './committee-write-lock';

@Entity('lock_test_parents')
class LockTestParent {
  @PrimaryColumn('uuid')
  id!: string;

  @OneToMany(() => LockTestChild, (child) => child.parent)
  children!: LockTestChild[];
}

@Entity('lock_test_children')
class LockTestChild {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ name: 'parent_id', type: 'uuid', nullable: true })
  parentId!: string | null;

  @ManyToOne(() => LockTestParent, (parent) => parent.children, {
    nullable: true,
  })
  parent!: LockTestParent | null;
}

interface MetadataDataSource extends DataSource {
  buildMetadatas(): Promise<void>;
}

describe('committeeWriteLock', () => {
  it('limits FOR UPDATE to the root table when nullable relations are loaded', async () => {
    const dataSource = new DataSource({
      type: 'postgres',
      entities: [LockTestParent, LockTestChild],
    });
    await (dataSource as MetadataDataSource).buildMetadatas();

    const query = dataSource
      .getRepository(LockTestParent)
      .createQueryBuilder('parent')
      .setFindOptions({
        relations: { children: true },
        lock: committeeWriteLock('lock_test_parents'),
      })
      .getQuery();

    expect(query).toContain('FOR UPDATE OF "parent"');
  });
});
