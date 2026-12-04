import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('ballots')
export class Ballot {
  @PrimaryGeneratedColumn()
  id: number;

  // osu! user id of the voter: one ballot per osu! account.
  @Column({ unique: true })
  voterId: number;

  @Column()
  voterUsername: string;

  @Column()
  voterCountryCode: string;

  // Set by an admin to discard troll / non-objective ballots.
  @Column({ default: false })
  excluded: boolean;

  @OneToMany(() => BallotEntry, (entry) => entry.ballot, {
    cascade: true,
    eager: true,
  })
  entries: BallotEntry[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

@Entity('ballot_entries')
export class BallotEntry {
  @PrimaryGeneratedColumn()
  id: number;

  // Entries dropped from a re-sent ballot are deleted, not left orphaned.
  @ManyToOne(() => Ballot, (ballot) => ballot.entries, {
    onDelete: 'CASCADE',
    orphanedRowAction: 'delete',
  })
  ballot: Ballot;

  @Column()
  playerId: number;

  @Column()
  points: number;
}
