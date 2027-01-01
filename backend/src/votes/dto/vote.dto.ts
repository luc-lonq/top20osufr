export interface BallotEntryDto {
  playerId: number;
  points: number;
}

export interface SubmitBallotDto {
  entries: BallotEntryDto[];
}

// Whether ballots can be sent right now.
export interface VoteStatusDto {
  open: boolean;
  // When the vote opens by itself; null: only from the switch.
  openAt: Date | null;
  // When the vote closes by itself; null: never.
  closeAt: Date | null;
}

// Admin: opens or closes the vote, or sets when it opens or closes (ISO
// dates, null for none).
export interface UpdateVoteStatusDto {
  open?: boolean;
  openAt?: string | null;
  closeAt?: string | null;
}

export interface BallotDto {
  id: number;
  voterId: number;
  voterUsername: string;
  voterCountryCode: string;
  excluded: boolean;
  entries: BallotEntryDto[];
  // False while places are left empty: saved, but not counted.
  complete: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// A voter's own ballot: they are not told when an admin excluded it.
export type MyBallotDto = Omit<BallotDto, 'excluded'>;

// A ballot in the admin list: its players' usernames come along.
export interface AdminBallotDto extends Omit<BallotDto, 'entries'> {
  entries: (BallotEntryDto & { username: string | null })[];
}

export interface ResultDto {
  playerId: number;
  username: string;
  avatarUrl: string;
  points: number;
  // How many counted ballots include the player.
  votes: number;
  // Votes per point value, e.g. { 10: 3, 9: 1 }.
  pointsBreakdown: Record<number, number>;
}

export interface ResultsDto {
  countedBallots: number;
  excludedBallots: number;
  // Not excluded, but with places left empty.
  incompleteBallots: number;
  results: ResultDto[];
}
