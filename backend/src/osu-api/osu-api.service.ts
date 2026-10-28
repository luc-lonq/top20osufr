import { Injectable, NotFoundException } from '@nestjs/common';

const OSU_BASE_URL = 'https://osu.ppy.sh';
// Selects the current score format (ended_at, mods as objects, ...).
const OSU_API_VERSION = '20240529';
// Refresh the token a minute before it actually expires.
const TOKEN_EXPIRY_MARGIN_MS = 60_000;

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
  is_restricted?: boolean;
  monthly_playcounts?: { start_date: string; count: number }[];
  statistics: {
    global_rank: number | null;
    country_rank: number | null;
    pp: number;
    play_count: number;
  };
}

export interface OsuScore {
  id: number;
  ended_at: string;
  pp: number | null;
  accuracy: number;
  max_combo: number;
  rank: string;
  mods: { acronym: string }[];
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
    covers: { 'list@2x'?: string; list?: string; cover?: string };
  };
}

export interface OsuRankingEntry {
  pp: number;
  global_rank: number | null;
  user: Pick<OsuUser, 'id' | 'username' | 'country_code' | 'avatar_url'>;
}

@Injectable()
export class OsuApiService {
  private token: string | null = null;
  private tokenExpiresAt = 0;

  async getToken(): Promise<string> {
    if (this.token && Date.now() < this.tokenExpiresAt) {
      return this.token;
    }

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

  // Returns null on 404, throws on any other error.
  private async get<T>(path: string, userToken?: string): Promise<T> {
    const token = userToken ?? (await this.getToken());
    const response = await fetch(`${OSU_BASE_URL}/api/v2${path}`, {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        'x-api-version': OSU_API_VERSION,
      },
    });
    if (response.status === 404) {
      return null as T;
    }
    if (!response.ok) {
      throw new Error(`osu! API ${path} failed: ${response.status}`);
    }
    return (await response.json()) as T;
  }

  private async requestToken(
    body: Record<string, string>,
  ): Promise<OsuTokenResponse> {
    const { clientId, clientSecret } = this.credentials();
    const response = await fetch(`${OSU_BASE_URL}/oauth/token`, {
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
