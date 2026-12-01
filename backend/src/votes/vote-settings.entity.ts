import { Column, Entity, PrimaryColumn } from 'typeorm';

// Whether ballots can be sent, switched by an admin at any time. A single
// row; open until an admin closes it.
@Entity('vote_settings')
export class VoteSettings {
  @PrimaryColumn()
  id: string;

  @Column({ default: true })
  open: boolean;
}
