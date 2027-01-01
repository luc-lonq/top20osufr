export interface SessionUser {
  id: number
  username: string
  countryCode: string
  avatarUrl: string
  playCount: number
  isAdmin: boolean
  canVote: boolean
  voteBlockers: string[]
}

export interface Player {
  // Place in the pp list, from the list endpoint: kept in a search.
  position?: number
  id: number
  username: string
  countryCode: string
  avatarUrl: string
  // Profile banner.
  coverUrl: string | null
  globalRank: number | null
  countryRank: number | null
  pp: number
  yearPlayCount: number
  isRestricted: boolean
  eligible: boolean
  eligibilityOverridden: boolean
  adminNote: string
  updatedAt: string
  votable: boolean
  ineligibilityReasons: string[]
  // Stats on January 1st 2026.
  previous: {
    globalRank: number | null
    countryRank: number | null
    pp: number | null
    playCount: number | null
  } | null
  // Place in the 2025 top 20, null when not in it.
  previousTopRank: number | null
  // Tournament badges awarded during 2026.
  badges: PlayerBadge[]
  // French tournaments of 2026 the player took part in.
  tournaments: PlayerTournament[]
  // World cups of 2026 where the player was in the French team.
  worldCups: Pick<WorldCup, 'slug' | 'name' | 'placement'>[]
}

export interface PlayerTournament {
  slug: string
  name: string
  startDate: string | null
  endDate: string | null
  url: string
  format: string
  participants: number
  // Final place [from, to]; null when out in the qualifiers.
  placement: [number, number] | null
  // Rank in the qualifiers, when the tournament had some.
  seed: number | null
}

export interface PlayerBadge {
  awardedAt: string
  description: string
  imageUrl: string
  // The tournament's page, when the badge links to one.
  url: string | null
}

// A badge with who won it (teammates share a badge).
export interface AdminBadge extends PlayerBadge {
  // Hidden by an admin: left out everywhere on the site. Only the admin
  // list has hidden badges.
  hidden: boolean
  winners: Pick<Player, 'id' | 'username' | 'avatarUrl' | 'countryCode'>[]
}

// One participant's result in a tournament.
export interface TournamentStanding {
  osuId: number
  username: string
  avatarUrl: string
  countryCode: string | null
  // Final place [from, to]; null when out in the qualifiers.
  placement: [number, number] | null
  seed: number | null
  // In this year's candidate list (has a player page).
  isCandidate: boolean
}

// A world cup's French team.
export interface WorldCup {
  slug: string
  name: string
  // France's final place [from, to].
  placement: [number, number]
  team: Omit<TournamentStanding, 'placement' | 'seed'>[]
}

export interface Tournament {
  slug: string
  name: string
  startDate: string | null
  endDate: string | null
  url: string
  format: string
  hasQualifiers: boolean
  results: TournamentStanding[]
}

// Whether ballots can be sent, and when the vote opens and closes by
// itself (null: no date).
export interface VoteStatus {
  open: boolean
  openAt: string | null
  closeAt: string | null
}

// When the osu! data was last synced, and its freeze for the vote.
export interface SyncStatus {
  lastSyncAt: string | null
  // null: no freeze planned.
  freezeAt: string | null
  frozenAt: string | null
  // True from freezeAt on: no more updates (the final sync may still run).
  frozen: boolean
}

// One place of the 2025 top 20.
export interface PreviousTopEntry {
  rank: number
  osuId: number
  username: string
  avatarUrl: string
  // Whether the player is in this year's list (has a player page).
  isCandidate: boolean
}

export interface Score {
  id: number
  endedAt: string
  pp: number | null
  accuracy: number
  maxCombo: number
  // The map's max combo, null when unknown.
  mapMaxCombo: number | null
  rank: string
  mods: string[]
  count300: number
  count100: number
  count50: number
  countMiss: number
  beatmap: {
    id: number
    title: string
    artist: string
    version: string
    creator: string
    // With the score's mods applied.
    starRating: number
    coverUrl: string | null
    // Wide banner, for the row background.
    backgroundUrl: string | null
  }
}

// Rows per page of the long lists.
export const PAGE_SIZE = 50

// One page of a long list.
export interface Page<T> {
  items: T[]
  // Size of the whole list.
  total: number
}

// Offset of the next page, or undefined when everything is loaded.
export function nextPageOffset<T>(
  lastPage: Page<T>,
  pages: Page<T>[],
): number | undefined {
  const loaded = pages.reduce((sum, page) => sum + page.items.length, 0)
  return loaded < lastPage.total && lastPage.items.length > 0
    ? loaded
    : undefined
}

// A play from the all-players ranking, with who set it.
export interface TopScore extends Score {
  player: Pick<Player, 'id' | 'username' | 'avatarUrl' | 'countryCode'>
}

export interface PlayerScores {
  pinned: Score[]
  best: Score[]
}

export interface PointTier {
  points: number
  slots: number
}

export interface BallotEntry {
  playerId: number
  points: number
}

export interface Ballot {
  id: number
  voterId: number
  voterUsername: string
  voterCountryCode: string
  entries: BallotEntry[]
  // False while places are left empty: saved, but not counted.
  complete: boolean
  createdAt: string
  updatedAt: string
}

// A ballot in the admin list, with its players' usernames.
export interface AdminBallot extends Omit<Ballot, 'entries'> {
  excluded: boolean
  entries: (BallotEntry & { username: string | null })[]
}

export interface Result {
  playerId: number
  username: string
  avatarUrl: string
  points: number
  votes: number
  pointsBreakdown: Record<number, number>
}

export interface Results {
  countedBallots: number
  excludedBallots: number
  // Not excluded, but with places left empty.
  incompleteBallots: number
  results: Result[]
}

// The backend's osu! request queues, plus 'login' (sign-ins, not queued).
export type OsuPriority = 'auth' | 'players' | 'plays' | 'starRatings' | 'login'

// Requests of one type sent to the osu! API during one bucket of time.
export interface OsuApiUsageBucket {
  time: string
  priority: OsuPriority
  requests: number
  rateLimited: number
  failed: number
}

// One request the backend sent to the osu! API.
export interface OsuApiRequest {
  id: number
  at: string
  priority: OsuPriority
  method: string
  path: string
  status: number
}

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  })
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      message?: string | string[]
    } | null
    const message = Array.isArray(body?.message)
      ? body.message.join(' ')
      : (body?.message ?? response.statusText)
    throw new ApiError(response.status, message)
  }
  if (response.status === 204) {
    return undefined as T
  }
  // Nest returns an empty 200 body for a null result.
  const text = await response.text()
  return (text ? JSON.parse(text) : null) as T
}

function send<T>(method: string, path: string, body?: unknown): Promise<T> {
  return request<T>(path, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

export const LOGIN_URL = '/api/auth/login'

export const api = {
  me: () => request<SessionUser>('/auth/me'),
  logout: () => send<void>('POST', '/auth/logout'),

  // 50 players by pp from `offset`. `search` matches part of the
  // username, `ids` asks for those players only.
  players: (
    offset: number,
    filters: { votableOnly?: boolean; search?: string; ids?: number[] } = {},
  ) => {
    const params = new URLSearchParams({
      offset: String(offset),
      limit: String(PAGE_SIZE),
    })
    if (filters.votableOnly) params.set('votable', 'true')
    if (filters.search) params.set('q', filters.search)
    if (filters.ids) params.set('ids', filters.ids.join(','))
    return request<Page<Player>>(`/players?${params}`)
  },
  player: (id: number) => request<Player>(`/players/${id}`),
  playerScores: (id: number) => request<PlayerScores>(`/players/${id}/scores`),
  topScores: (offset: number) =>
    request<Page<TopScore>>(`/scores?offset=${offset}&limit=${PAGE_SIZE}`),
  syncStatus: () => request<SyncStatus>('/players/sync-status'),
  // Admin: freeze now or unfreeze, or move the freeze date (null: none).
  updateFreeze: (update: { frozen?: boolean; freezeAt?: string | null }) =>
    send<SyncStatus>('PUT', '/players/freeze', update),
  tournaments: () => request<Tournament[]>('/tournaments'),
  worldCups: () => request<WorldCup[]>('/tournaments/world-cups'),
  previousTop: () => request<PreviousTopEntry[]>('/players/previous-top'),
  addPlayer: (user: string) => send<Player>('POST', '/players', { user }),
  importPlayers: (count: number) =>
    send<Player[]>('POST', '/players/import', { count }),
  refreshPlayers: () => send<void>('POST', '/players/refresh'),
  // `eligible: null` hands eligibility back to the playcount rule.
  updatePlayer: (
    id: number,
    update: { eligible?: boolean | null; adminNote?: string },
  ) => send<Player>('PATCH', `/players/${id}`, update),
  deletePlayer: (id: number) => send<void>('DELETE', `/players/${id}`),

  tiers: () => request<PointTier[]>('/votes/tiers'),
  voteStatus: () => request<VoteStatus>('/votes/status'),
  // Admin: opens or closes the vote, or sets when it closes (null: never).
  updateVoteStatus: (update: {
    open?: boolean
    openAt?: string | null
    closeAt?: string | null
  }) =>
    send<VoteStatus>('PUT', '/votes/status', update),
  clearBallots: () => send<{ deleted: number }>('DELETE', '/votes/ballots'),
  myBallot: () => request<Ballot | null>('/votes/me'),
  submitBallot: (entries: BallotEntry[]) =>
    send<Ballot>('PUT', '/votes/me', { entries }),
  ballots: (offset: number) =>
    request<Page<AdminBallot>>(
      `/votes/ballots?offset=${offset}&limit=${PAGE_SIZE}`,
    ),
  // The French players' visible badges.
  badges: () => request<AdminBadge[]>('/badges'),
  adminBadges: () => request<AdminBadge[]>('/badges/admin'),
  setBadgeHidden: (imageUrl: string, hidden: boolean) =>
    send<AdminBadge[]>('PATCH', '/badges', { imageUrl, hidden }),
  setBallotExcluded: (id: number, excluded: boolean) =>
    send<Ballot>('PATCH', `/votes/ballots/${id}`, { excluded }),
  results: () => request<Results>('/votes/results'),
  // Admin: osu! API requests since `since`, in buckets of `bucket` minutes;
  // buckets and types without requests are left out.
  osuApiUsage: (since: string, bucket: number) =>
    request<OsuApiUsageBucket[]>(
      `/osu-api/usage?${new URLSearchParams({ since, bucket: String(bucket) })}`,
    ),
  // Admin: the osu! API requests sent from `from` to `to` (excluded), the
  // first 1000.
  osuApiRequests: (from: string, to: string) =>
    request<Page<OsuApiRequest>>(
      `/osu-api/requests?${new URLSearchParams({ from, to })}`,
    ),
}
