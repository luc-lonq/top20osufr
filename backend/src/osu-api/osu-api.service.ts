import { Injectable, Logger, NotFoundException } from '@nestjs/common';

const OSU_BASE_URL = 'https://osu.ppy.sh';
// Selects the current score format (ended_at, mods as objects, ...).
const OSU_API_VERSION = '20240529';
// Refresh the token a minute before it actually expires.
const TOKEN_EXPIRY_MARGIN_MS = 60_000;
// API requests in flight at once, across the whole app, to stay under
// osu!'s rate limit.
const MAX_CONCURRENT_REQUESTS = 6;
// Retries of a request answered 429 (rate limited).
const MAX_RETRIES = 4;
// Longer waits fail the request instead of leaving it hanging.
const MAX_RETRY_WAIT_MS = 30_000;

interface OsuTokenResponse {
  access_token: string;
  expires_in: number;
  token_type: string;
}

export interface OsuUser {
  id: number;
  username: string;
  country_code: string;
  avatar_url: string;
  // Profile banner (cover_url is the older field).
  cover?: { url: string | null };
  cover_url?: string | null;
  is_restricted?: boolean;
  badges?: OsuBadge[];
  monthly_playcounts?: { start_date: string; count: number }[];
  statistics: {
    global_rank: number | null;
    country_rank: number | null;
    pp: number;
    play_count: number;
  };
}

// A profile badge, mostly given to tournament winners.
export interface OsuBadge {
  awarded_at: string;
  description: string;
  image_url: string;
  'image@2x_url'?: string;
  // Usually the tournament's forum topic.
  url: string | null;
}

export interface OsuScore {
  id: number;
  ended_at: string;
  pp: number | null;
  accuracy: number;
  max_combo: number;
  rank: string;
  mods: OsuMod[];
  // Judgement counts (great = 300, ok = 100, meh = 50); zeros are omitted.
  statistics: Partial<Record<string, number>>;
  // Best possible counts on the map, which give its max combo.
  maximum_statistics: Partial<Record<string, number>>;
  beatmap: {
    id: number;
    version: string;
    difficulty_rating: number;
  };
  beatmapset: {
    id: number;
    title: string;
    artist: string;
    creator: string;
    covers: {
      'list@2x'?: string;
      list?: string;
      cover?: string;
      'cover@2x'?: string;
    };
  };
}

export interface OsuMod {
  acronym: string;
  settings?: Record<string, unknown>;
}

export interface OsuBeatmapAttributes {
  star_rating: number;
  max_combo: number;
}

export type OsuUserCompact = Pick<
  OsuUser,
  'id' | 'username' | 'country_code' | 'avatar_url'
>;

export interface OsuRankingEntry {
  pp: number;
  global_rank: number | null;
  user: Pick<OsuUser, 'id' | 'username' | 'country_code' | 'avatar_url'>;
}

@Injectable()
export class OsuApiService {
  private readonly logger = new Logger(OsuApiService.name);
  private token: string | null = null;
  private tokenExpiresAt = 0;
  // The token request in flight, shared by every caller that needs one.
  private tokenRequest: Promise<string> | null = null;
  private freeSlots = MAX_CONCURRENT_REQUESTS;
  private readonly waiting: (() => void)[] = [];

  getToken(): Promise<string> {
    if (this.token && Date.now() < this.tokenExpiresAt) {
      return Promise.resolve(this.token);
    }
    this.tokenRequest ??= this.fetchAppToken().finally(() => {
      this.tokenRequest = null;
    });
    return this.tokenRequest;
  }

  private async fetchAppToken(): Promise<string> {
    const data = await this.requestToken({
      grant_type: 'client_credentials',
      scope: 'public',
    });
    this.token = data.access_token;
    this.tokenExpiresAt =
      Date.now() + data.expires_in * 1000 - TOKEN_EXPIRY_MARGIN_MS;
    return this.token;
  }

  getAuthorizeUrl(redirectUri: string, state: string): string {
    const params = new URLSearchParams({
      client_id: this.credentials().clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'identify',
      state,
    });
    return `${OSU_BASE_URL}/oauth/authorize?${params}`;
  }

  // Exchanges an OAuth authorization code for a user access token.
  async exchangeCode(code: string, redirectUri: string): Promise<string> {
    const data = await this.requestToken({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
    });
    return data.access_token;
  }

  // The user who owns `userToken`, with osu!standard statistics.
  getMe(userToken: string): Promise<OsuUser> {
    return this.get<OsuUser>('/me/osu', userToken);
  }

  // `user` is an osu! user id, or a username prefixed with '@'.
  // Restricted users are not visible to the API and come back as 404.
  async getUser(user: number | string): Promise<OsuUser> {
    const result = await this.get<OsuUser>(
      `/users/${encodeURIComponent(user)}/osu`,
    );
    if (!result) {
      throw new NotFoundException(`osu! user ${user} not found`);
    }
    return result;
  }

  async getUserScores(
    userId: number,
    type: 'best' | 'pinned',
  ): Promise<OsuScore[]> {
    return (
      (await this.get<OsuScore[]>(
        `/users/${userId}/scores/${type}?mode=osu&limit=100`,
      )) ?? []
    );
  }

  // Difficulty of a beatmap with the given mods (star rating changes with
  // DT, HR, ...).
  async getBeatmapAttributes(
    beatmapId: number,
    mods: OsuMod[],
  ): Promise<OsuBeatmapAttributes | null> {
    const result = await this.request<{
      attributes: OsuBeatmapAttributes;
    }>(`/beatmaps/${beatmapId}/attributes`, {
      method: 'POST',
      body: { mods, ruleset: 'osu' },
    });
    return result?.attributes ?? null;
  }

  // Up to 50 users' public profiles in one request.
  async getUsers(ids: number[]): Promise<OsuUserCompact[]> {
    const params = new URLSearchParams(ids.map((id) => ['ids[]', String(id)]));
    const result = await this.get<{ users: OsuUserCompact[] }>(
      `/users?${params}`,
    );
    return result?.users ?? [];
  }

  // One page (50 players) of a country's osu!standard pp ranking.
  async getCountryRanking(
    country: string,
    page: number,
  ): Promise<OsuRankingEntry[]> {
    const params = new URLSearchParams({
      country,
      'cursor[page]': String(page),
    });
    const result = await this.get<{ ranking: OsuRankingEntry[] }>(
      `/rankings/osu/performance?${params}`,
    );
    return result?.ranking ?? [];
  }

  private get<T>(path: string, userToken?: string): Promise<T> {
    return this.request<T>(path, { userToken });
  }

  // Returns null on 404, throws on any other error.
  private async request<T>(
    path: string,
    options: { method?: 'GET' | 'POST'; body?: unknown; userToken?: string },
  ): Promise<T> {
    const token = options.userToken ?? (await this.getToken());
    const response = await this.fetchWithRetry(
      `${OSU_BASE_URL}/api/v2${path}`,
      {
        method: options.method ?? 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
          'x-api-version': OSU_API_VERSION,
          ...(options.body !== undefined && {
            'Content-Type': 'application/json',
          }),
        },
        body:
          options.body === undefined ? undefined : JSON.stringify(options.body),
      },
    );
    if (response.status === 404) {
      return null as T;
    }
    if (!response.ok) {
      throw new Error(`osu! API ${path} failed: ${response.status}`);
    }
    return (await response.json()) as T;
  }

  // Waits for a free slot, and on 429 waits as long as osu! asks
  // (Retry-After) or longer each time, then tries again.
  private async fetchWithRetry(
    url: string,
    init: RequestInit,
  ): Promise<Response> {
    const path = url.slice(OSU_BASE_URL.length);
    for (let attempt = 0; ; attempt++) {
      const response = await this.throttled(() => fetch(url, init));
      if (response.status !== 429 || attempt >= MAX_RETRIES) {
        return response;
      }
      const retryAfter = Number(response.headers.get('retry-after'));
      const delayMs = retryAfter > 0 ? retryAfter * 1000 : 1000 * 2 ** attempt;
      if (delayMs > MAX_RETRY_WAIT_MS) {
        this.logger.warn(
          `Rate limited on ${path} for ${Math.round(delayMs / 1000)}s, giving up`,
        );
        return response;
      }
      this.logger.warn(`Rate limited on ${path}, retrying in ${delayMs}ms`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  private async throttled<T>(task: () => Promise<T>): Promise<T> {
    if (this.freeSlots === 0) {
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    } else {
      this.freeSlots--;
    }
    try {
      return await task();
    } finally {
      const next = this.waiting.shift();
      if (next) {
        next();
      } else {
        this.freeSlots++;
      }
    }
  }

  private async requestToken(
    body: Record<string, string>,
  ): Promise<OsuTokenResponse> {
    const { clientId, clientSecret } = this.credentials();
    const response = await this.fetchWithRetry(`${OSU_BASE_URL}/oauth/token`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: Number(clientId),
        client_secret: clientSecret,
        ...body,
      }),
    });
    if (!response.ok) {
      throw new Error(`osu! token request failed: ${response.status}`);
    }
    return (await response.json()) as OsuTokenResponse;
  }

  private credentials(): { clientId: string; clientSecret: string } {
    const clientId = process.env.OSU_CLIENT_ID;
    const clientSecret = process.env.OSU_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      throw new Error('OSU_CLIENT_ID and OSU_CLIENT_SECRET must be set');
    }
    return { clientId, clientSecret };
  }
}
