import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  FRANCOPHONE_COUNTRIES,
  MIN_VOTER_PLAYCOUNT,
} from '../common/vote-rules';
import { OsuApiService } from '../osu-api/osu-api.service';
import { SessionUser } from './session-user';

@Injectable()
export class AuthService {
  constructor(
    private readonly osuApi: OsuApiService,
    private readonly jwtService: JwtService,
  ) {}

  get redirectUri(): string {
    return (
      process.env.OSU_REDIRECT_URI ?? 'http://localhost:5173/api/auth/callback'
    );
  }

  getAuthorizeUrl(state: string): string {
    return this.osuApi.getAuthorizeUrl(this.redirectUri, state);
  }

  // Exchanges the OAuth code and returns a signed session token.
  async login(code: string): Promise<string> {
    const userToken = await this.osuApi.exchangeCode(code, this.redirectUri);
    const me = await this.osuApi.getMe(userToken);

    const voteBlockers: string[] = [];
    if (!FRANCOPHONE_COUNTRIES.has(me.country_code)) {
      voteBlockers.push(
        'Seuls les joueurs de pays francophones peuvent voter.',
      );
    }
    if (me.statistics.play_count < MIN_VOTER_PLAYCOUNT) {
      voteBlockers.push(
        `Il faut au moins ${MIN_VOTER_PLAYCOUNT} de playcount total pour voter.`,
      );
    }

    const user: SessionUser = {
      id: me.id,
      username: me.username,
      countryCode: me.country_code,
      avatarUrl: me.avatar_url,
      playCount: me.statistics.play_count,
      isAdmin: adminIds().has(me.id),
      canVote: voteBlockers.length === 0,
      voteBlockers,
    };
    return this.jwtService.signAsync(user);
  }
}

function adminIds(): Set<number> {
  return new Set(
    (process.env.ADMIN_OSU_IDS ?? '')
      .split(',')
      .map((id) => Number(id.trim()))
      .filter(Boolean),
  );
}
