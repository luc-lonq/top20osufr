import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

export interface PlayerBadge {
  awardedAt: string;
  description: string;
  imageUrl: string;
  // The tournament's page, when the badge links to one.
  url: string | null;
}

@Entity('players')
export class Player {
  // osu! user id.
  @PrimaryColumn()
  id: number;

  @Column()
  username: string;

  @Column()
  countryCode: string;

  @Column()
  avatarUrl: string;

  // Profile banner.
  @Column({ type: 'varchar', nullable: true })
  coverUrl: string | null;

  @Column({ type: 'int', nullable: true })
  globalRank: number | null;

  @Column({ type: 'int', nullable: true })
  countryRank: number | null;

  @Column({ type: 'real', default: 0 })
  pp: number;

  // Total playcount, kept for the snapshot taken at the freeze.
  @Column({ default: 0 })
  playCount: number;

  // Last time seen online on osu!, null when the player hides it.
  @Column({ type: 'timestamptz', nullable: true })
  lastVisit: Date | null;

  // Profile badges (tournament wins) awarded during the vote year.
  @Column({ type: 'jsonb', default: [] })
  badges: PlayerBadge[];

  // Sum of the monthly playcounts of the vote year.
  @Column({ default: 0 })
  yearPlayCount: number;

  // Set when the osu! API no longer returns the user.
  @Column({ default: false })
  isRestricted: boolean;

  // Follows the playcount rule automatically, until an admin sets it by hand
  // (rules the API cannot check: restricted 6+ months, BWS, exceptions...).
  @Column({ default: true })
  eligible: boolean;

  // True once an admin set `eligible` by hand: stat refreshes keep it.
  @Column({ default: false })
  eligibilityOverridden: boolean;

  @Column({ type: 'text', default: '' })
  adminNote: string;

  @UpdateDateColumn()
  updatedAt: Date;
}
