import { Column, Entity, PrimaryColumn } from 'typeorm';

// Whether ballots can be sent, switched by an admin at any time. A single
// row; closed until the osu! data freezes or an admin opens it, and closes
// by itself at closeAt.
@Entity('vote_settings')
export class VoteSettings {
  @PrimaryColumn()
  id: string;

  @Column({ default: false })
  open: boolean;

  // When the vote closes by itself; null: never.
  @Column({ type: 'timestamptz', nullable: true })
  closeAt: Date | null;

  // The data freeze that last opened the vote, so each freeze opens it once
  // and an admin can still close it afterwards.
  @Column({ type: 'timestamptz', nullable: true })
  openedForFreezeAt: Date | null;
}
