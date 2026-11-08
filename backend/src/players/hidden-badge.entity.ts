import { Entity, PrimaryColumn } from 'typeorm';

// A badge an admin hid from the site (awarded during the vote year for a
// tournament of the year before, ...). Hidden for every player who has it.
@Entity('hidden_badges')
export class HiddenBadge {
  // Badges are told apart by their image: teammates get the same one.
  @PrimaryColumn()
  imageUrl: string;
}
