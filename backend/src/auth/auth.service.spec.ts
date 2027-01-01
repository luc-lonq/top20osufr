import { JwtService } from '@nestjs/jwt';
import { OsuApiService, OsuUser } from '../osu-api/osu-api.service';
import { AuthService } from './auth.service';
import { SessionUser } from './session-user';

describe('AuthService', () => {
  const jwt = new JwtService({ secret: 'test' });

  async function login(me: Partial<OsuUser>): Promise<SessionUser> {
    const osuApi = {
      exchangeCode: () => Promise.resolve('user-token'),
      getMe: () =>
        Promise.resolve({
          id: 1,
          username: 'someone',
          country_code: 'FR',
          avatar_url: '',
          statistics: { play_count: 50_000 },
          ...me,
        }),
    } as unknown as OsuApiService;
    const token = await new AuthService(osuApi, jwt).login('code');
    return jwt.verify<SessionUser>(token);
  }

  afterEach(() => {
    delete process.env.ADMIN_OSU_IDS;
  });

  it('lets a French player with enough playcount vote', async () => {
    expect(await login({})).toMatchObject({ canVote: true, voteBlockers: [] });
  });

  it('blocks players outside French-speaking countries and low playcounts', async () => {
    const user = await login({
      country_code: 'US',
      statistics: { play_count: 100 } as OsuUser['statistics'],
    });
    expect(user.canVote).toBe(false);
    expect(user.voteBlockers).toHaveLength(2);
  });

  it('blocks restricted accounts', async () => {
    const user = await login({ is_restricted: true });
    expect(user.canVote).toBe(false);
    expect(user.voteBlockers).toHaveLength(1);
  });

  it('makes admins of the ids in ADMIN_OSU_IDS only', async () => {
    process.env.ADMIN_OSU_IDS = '5, 12';
    expect((await login({ id: 12 })).isAdmin).toBe(true);
    expect((await login({ id: 1 })).isAdmin).toBe(false);
  });
});
