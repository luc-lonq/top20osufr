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
}

export interface BallotDto {
  id: number;
  voterId: number;
  voterUsername: string;
  voterCountryCode: string;
  excluded: boolean;
  entries: BallotEntryDto[];
  createdAt: Date;
  updatedAt: Date;
}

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
  results: ResultDto[];
}
