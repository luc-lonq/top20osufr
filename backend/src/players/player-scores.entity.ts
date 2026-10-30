import { Column, Entity, PrimaryColumn } from 'typeorm';
import type { ScoreDto } from './dto/player.dto';

// A player's plays of the vote year, as of the last sync. Visitors read
// these rows; only the background sync calls the osu! API.
@Entity('player_scores')
export class PlayerScores {
  // osu! user id, same as Player.id.
  @PrimaryColumn()
  playerId: number;

  @Column({ type: 'jsonb' })
  pinned: ScoreDto[];

  @Column({ type: 'jsonb' })
  best: ScoreDto[];

  @Column({ type: 'timestamptz' })
  syncedAt: Date;
}
