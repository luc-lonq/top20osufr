import { Column, Entity, PrimaryColumn } from 'typeorm';

// Whether ballots can be sent, switched by an admin at any time. A single
// row; opens by itself at openAt and closes by itself at closeAt.
@Entity('vote_settings')
export class VoteSettings {
  @PrimaryColumn()
  id: string;

  @Column({ default: false })
  open: boolean;

  // When the vote closes by itself; null: never.
  @Column({ type: 'timestamptz', nullable: true })
  closeAt: Date | null;

  // When the vote opens by itself; null: only from the switch.
  @Column({ type: 'timestamptz', nullable: true })
  openAt: Date | null;
}
