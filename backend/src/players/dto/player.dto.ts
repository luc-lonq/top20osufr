import { LegacySnapshot } from '../../legacy/legacy.service';
import type { PlayerTournament } from '../../tournaments/player-tournaments';
import type { WorldCup } from '../../tournaments/world-cups-2026';
import type { PlayerBadge } from '../player.entity';

export interface PlayerDto {
  id: number;
  username: string;
  countryCode: string;
  avatarUrl: string;
  coverUrl: string | null;
  globalRank: number | null;
  countryRank: number | null;
  pp: number;
  yearPlayCount: number;
  isRestricted: boolean;
  eligible: boolean;
  eligibilityOverridden: boolean;
  adminNote: string;
  updatedAt: Date;
  // Whether the player can receive votes, and why not.
  votable: boolean;
  ineligibilityReasons: string[];
  // Stats on January 1st 2026, to show the evolution over the year.
  previous: Omit<LegacySnapshot, 'osuId' | 'username'> | null;
  // Place in the 2025 top 20, null when not in it.
  previousTopRank: number | null;
  // Tournament badges awarded during the vote year.
  badges: PlayerBadge[];
  // French tournaments of the vote year the player took part in.
  tournaments: PlayerTournament[];
  // World cups of the vote year where the player was in the French team.
  worldCups: Pick<WorldCup, 'slug' | 'name'>[];
}

// A badge in the admin list, with who won it.
export interface AdminBadgeDto extends PlayerBadge {
  hidden: boolean;
  winners: { id: number; username: string }[];
}

export interface UpdateBadgeDto {
  imageUrl: string;
  hidden: boolean;
}

// One place of the 2025 top 20.
export interface PreviousTopEntryDto {
  rank: number;
  osuId: number;
  // Current username when the player is in the list, else the one of
  // January 1st 2026.
  username: string;
  avatarUrl: string;
  // Whether the player is in this year's list (has a player page).
  isCandidate: boolean;
}

export interface ScoreDto {
  id: number;
  endedAt: string;
  pp: number | null;
  accuracy: number;
  maxCombo: number;
  // The map's max combo, null when the API does not tell.
  mapMaxCombo: number | null;
  rank: string;
  mods: string[];
  count300: number;
  count100: number;
  count50: number;
  countMiss: number;
  beatmap: {
    id: number;
    title: string;
    artist: string;
    version: string;
    creator: string;
    // With the score's mods applied.
    starRating: number;
    coverUrl: string | null;
    // Wide banner, for the row background.
    backgroundUrl: string | null;
  };
}

// A play from the all-players ranking, with who set it.
export interface TopScoreDto extends ScoreDto {
  player: Pick<PlayerDto, 'id' | 'username' | 'avatarUrl' | 'countryCode'>;
}

export interface PlayerScoresDto {
  pinned: ScoreDto[];
  best: ScoreDto[];
}

export interface SyncStatusDto {
  lastSyncAt: Date | null;
  // When the data freezes for the vote, and when it actually did.
  freezeAt: Date;
  frozenAt: Date | null;
  // True from freezeAt on: no more updates (the final sync may still run).
  frozen: boolean;
}

export interface AddPlayerDto {
  // osu! user id or username.
  user: string;
}

export interface ImportPlayersDto {
  // How many players of the FR pp ranking to import.
  count: number;
}

export interface UpdatePlayerDto {
  // null hands eligibility back to the playcount rule.
  eligible?: boolean | null;
  adminNote?: string;
}
