import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

// The osu! profile of a tournament participant who may not be a candidate,
// to show their name and avatar in the standings. Refreshed by the sync.
@Entity('tournament_players')
export class TournamentPlayer {
  // osu! user id.
  @PrimaryColumn()
  id: number;

  @Column()
  username: string;

  @Column()
  avatarUrl: string;

  @Column({ type: 'varchar', nullable: true })
  countryCode: string | null;

  @UpdateDateColumn()
  updatedAt: Date;
}
