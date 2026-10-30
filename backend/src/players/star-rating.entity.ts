import { Column, Entity, PrimaryColumn } from 'typeorm';

// A beatmap's star rating with a set of mods, from the osu! API. A ranked
// map's difficulty does not change, so rows are kept forever.
@Entity('star_ratings')
export class StarRating {
  // Beatmap id and the mods that change difficulty, e.g. "123:[DT,HD]".
  @PrimaryColumn()
  key: string;

  @Column({ type: 'real' })
  starRating: number;
}
