export interface SessionUser {
  id: number;
  username: string;
  countryCode: string;
  avatarUrl: string;
  playCount: number;
  isAdmin: boolean;
  canVote: boolean;
  // Why the user cannot vote, empty when canVote is true.
  voteBlockers: string[];
}

export const SESSION_COOKIE = 'session';
export const OAUTH_STATE_COOKIE = 'oauth_state';
