import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { LegacyService } from '../legacy/legacy.service';
import { OsuApiService, OsuUser } from '../osu-api/osu-api.service';
import { Player } from './player.entity';
import { PlayersService } from './players.service';

function osuUser(yearPlayCount: number): OsuUser {
  return {
    id: 1,
    username: 'player',
    country_code: 'FR',
    avatar_url: '',
    monthly_playcounts: [
      { start_date: '2025-12-01', count: 99_999 },
      { start_date: '2026-03-01', count: yearPlayCount },
    ],
    statistics: {
      global_rank: 100,
      country_rank: 5,
      pp: 12_000,
      play_count: 1,
    },
  };
}

describe('PlayersService', () => {
  let service: PlayersService;
  let stored: Player | null;
  const osuApi = { getUser: jest.fn() };

  beforeEach(async () => {
    stored = null;
    const repository = {
      findOneBy: () => Promise.resolve(stored && { ...stored }),
      create: (player: Partial<Player>) => ({ ...player }) as Player,
      save: (player: Player) => {
        stored = { ...player };
        return Promise.resolve(player);
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlayersService,
        { provide: getRepositoryToken(Player), useValue: repository },
        { provide: OsuApiService, useValue: osuApi },
        {
          provide: LegacyService,
          useValue: { getSnapshot: () => null },
        },
      ],
    }).compile();

    service = module.get<PlayersService>(PlayersService);
  });

  it('counts only the playcount of the vote year', async () => {
    osuApi.getUser.mockResolvedValue(osuUser(6_000));
    const player = await service.addPlayer('1');
    expect(player.yearPlayCount).toBe(6_000);
    expect(player.votable).toBe(true);
  });

  it('makes a player under 5000 playcount ineligible', async () => {
    osuApi.getUser.mockResolvedValue(osuUser(4_999));
    const player = await service.addPlayer('1');
    expect(player.eligible).toBe(false);
    expect(player.votable).toBe(false);
    expect(player.ineligibilityReasons[0]).toContain('5000');
  });

  it('lets an admin override the playcount rule, kept across refreshes', async () => {
    osuApi.getUser.mockResolvedValue(osuUser(4_999));
    await service.addPlayer('1');
    await service.updatePlayer(1, { eligible: true });
    const refreshed = await service.addPlayer('1');
    expect(refreshed.eligibilityOverridden).toBe(true);
    expect(refreshed.votable).toBe(true);
  });

  it('goes back to the playcount rule when the override is removed', async () => {
    osuApi.getUser.mockResolvedValue(osuUser(4_999));
    await service.addPlayer('1');
    await service.updatePlayer(1, { eligible: true });
    const player = await service.updatePlayer(1, { eligible: null });
    expect(player.eligibilityOverridden).toBe(false);
    expect(player.votable).toBe(false);
  });
});
