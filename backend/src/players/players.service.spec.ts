import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { LegacyService } from '../legacy/legacy.service';
import { OsuApiService, OsuScore, OsuUser } from '../osu-api/osu-api.service';
import { Player } from './player.entity';
import { StarRating } from './star-rating.entity';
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

function osuScore(
  id: number,
  pp: number,
  endedAt: string,
  mods: string[] = [],
): OsuScore {
  return {
    id,
    ended_at: endedAt,
    pp,
    accuracy: 0.99,
    max_combo: 1000,
    rank: 'S',
    mods: mods.map((acronym) => ({ acronym })),
    statistics: { great: 900, ok: 20, meh: 2, miss: 1 },
    // A classic score: slider ticks come as legacy_combo_increase.
    maximum_statistics: { great: 923, legacy_combo_increase: 300 },
    beatmap: { id, version: 'Insane', difficulty_rating: 6 },
    beatmapset: {
      id,
      title: 'map',
      artist: 'artist',
      creator: 'mapper',
      covers: {},
    },
  };
}

describe('PlayersService', () => {
  let service: PlayersService;
  let stored: Player | null;
  const osuApi = {
    getUser: jest.fn(),
    getUserScores: jest.fn(),
    getBeatmapAttributes: jest.fn(),
  };

  beforeEach(async () => {
    stored = null;
    const repository = {
      find: () => Promise.resolve(stored ? [{ ...stored }] : []),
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
        {
          provide: getRepositoryToken(StarRating),
          useValue: {
            findOneBy: () => Promise.resolve(null),
            save: (row: StarRating) => Promise.resolve(row),
          },
        },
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

  it('ranks the plays of the vote year by pp', async () => {
    osuApi.getUser.mockResolvedValue(osuUser(6_000));
    await service.addPlayer('1');
    osuApi.getUserScores.mockImplementation((_id: number, type: string) =>
      Promise.resolve(
        type === 'best'
          ? [
              osuScore(1, 900, '2025-12-31T23:00:00Z'),
              osuScore(2, 500, '2026-02-01T10:00:00Z'),
              osuScore(3, 700, '2026-05-01T10:00:00Z'),
            ]
          : [],
      ),
    );
    const scores = await service.getTopScores();
    expect(scores.map((score) => score.id)).toEqual([3, 2]);
    expect(scores[0].player).toMatchObject({ id: 1 });
  });

  it('gives hit counts and the map max combo', async () => {
    osuApi.getUser.mockResolvedValue(osuUser(6_000));
    await service.addPlayer('1');
    osuApi.getUserScores.mockResolvedValue([
      osuScore(1, 500, '2026-02-01T10:00:00Z'),
    ]);
    const { best } = await service.getScores(1);
    expect(best[0]).toMatchObject({
      count300: 900,
      count100: 20,
      count50: 2,
      countMiss: 1,
      mapMaxCombo: 1223,
    });
  });

  it('fetches the star rating once per map and mods, only for mods that change it', async () => {
    osuApi.getUser.mockResolvedValue(osuUser(6_000));
    await service.addPlayer('1');
    osuApi.getBeatmapAttributes.mockClear();
    osuApi.getBeatmapAttributes.mockResolvedValue({
      star_rating: 8.5,
      max_combo: 1223,
    });
    osuApi.getUserScores.mockImplementation((_id: number, type: string) =>
      Promise.resolve(
        type === 'best'
          ? [
              osuScore(1, 500, '2026-02-01T10:00:00Z', ['HD', 'DT']),
              osuScore(2, 400, '2026-02-01T10:00:00Z', ['CL']),
            ]
          : [osuScore(1, 500, '2026-02-01T10:00:00Z', ['DT', 'HD'])],
      ),
    );
    const { best, pinned } = await service.getScores(1);
    expect(best.map((score) => score.beatmap.starRating)).toEqual([8.5, 6]);
    expect(pinned[0].beatmap.starRating).toBe(8.5);
    expect(osuApi.getBeatmapAttributes).toHaveBeenCalledTimes(1);
    expect(osuApi.getBeatmapAttributes).toHaveBeenCalledWith(1, [
      { acronym: 'DT' },
      { acronym: 'HD' },
    ]);
  });
});
