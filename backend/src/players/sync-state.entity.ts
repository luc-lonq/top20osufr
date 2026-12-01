import { Column, Entity, PrimaryColumn } from 'typeorm';

// When the osu! data was last synced, and whether it is frozen for the
// vote. A single row.
@Entity('sync_state')
export class SyncState {
  @PrimaryColumn()
  id: string;

  @Column({ type: 'timestamptz', nullable: true })
  lastSyncAt: Date | null;

  // When the data freezes, once an admin has set it (freezeAtSet), else
  // DATA_FREEZE_AT. null with freezeAtSet: no freeze planned.
  @Column({ type: 'timestamptz', nullable: true })
  freezeAt: Date | null;

  @Column({ default: false })
  freezeAtSet: boolean;

  // Set by the final sync at the freeze: no sync runs after it.
  @Column({ type: 'timestamptz', nullable: true })
  frozenAt: Date | null;

  // The SQLite snapshot written at the freeze, for next year's comparison.
  @Column({ type: 'varchar', nullable: true })
  snapshotPath: string | null;
}
