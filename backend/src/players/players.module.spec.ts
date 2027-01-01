import { BadRequestException, ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { LegacyService } from '../legacy/legacy.service';
import {
  OsuApiService,
  OsuScore,
  OsuUser,
  OsuRateLimitedError,
} from '../osu-api/osu-api.service';
import { HiddenBadge } from './hidden-badge.entity';
import { PlayerScores } from './player-scores.entity';
import { Player } from './player.entity';
import { StarRating } from './star-rating.entity';
import { DATA_FREEZE_AT } from '../common/vote-rules';
import { TournamentsService } from '../tournaments/tournaments.service';
import { BadgesService } from './badges.service';
import { PlayersService } from './players.service';
import { ScoresService } from './scores.service';
import { SnapshotService } from './snapshot.service';
import { SyncState } from './sync-state.entity';
import { SyncStateService } from './sync-state.service';
import { SyncService } from './sync.service';

function osuUser(yearPlayCount: number): OsuUser {
  return {
    id: 1,
    username: 'player',
    country_code: 'FR',
    avatar_url: '',
    badges: [
      {
        awarded_at: '2025-06-01T00:00:00Z',
        description: 'Old Tournament Winner',
        image_url: 'old.png',
        url: '',
      },
      {
        awarded_at: '2026-03-01T00:00:00Z',
        description: 'French Tournament 2026 Winner',
        image_url: 'ft.png',
        'image@2x_url': 'ft@2x.png',
        url: 'https://osu.ppy.sh/community/forums/topics/1',
      },
    ],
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

// The players module's services together, on in-memory repositories.
describe('Players module', () => {
  let players: PlayersService;
  let scores: ScoresService;
  let sync: SyncService;
  let badges: BadgesService;
  let syncState: SyncStateService;
  let stored: Player | null;
  let scoreRows: Map<number, PlayerScores>;
  let syncStateRow: SyncState | null;
  let hiddenBadges: HiddenBadge[];
  const snapshotService = { exportPlayers: jest.fn() };
  const osuApi = {
    getUser: jest.fn(),
    getUserScores: jest.fn(),
    getBeatmapAttributes: jest.fn(),
    getCountryRanking: jest.fn(),
  };

  beforeEach(async () => {
    // The day before the freeze, whatever the real date is.
    // Only the date is faked: the timers stay real.
    jest.useFakeTimers({
      now: DATA_FREEZE_AT.getTime() - 24 * 3_600_000,
      doNotFake: [
        'hrtime',
        'nextTick',
        'performance',
        'queueMicrotask',
        'setImmediate',
        'clearImmediate',
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
      ],
    });
    stored = null;
    scoreRows = new Map();
    syncStateRow = null;
    hiddenBadges = [];
    snapshotService.exportPlayers
      .mockReset()
      .mockReturnValue('snapshots/players-2026-12-31.sqlite');
    osuApi.getUserScores.mockReset().mockResolvedValue([]);
    const repository = {
      count: () => Promise.resolve(stored ? 1 : 0),
      find: () => Promise.resolve(stored ? [{ ...stored }] : []),
      findOneBy: () => Promise.resolve(stored && { ...stored }),
      existsBy: () => Promise.resolve(stored !== null),
      create: (player: Partial<Player>) => ({ ...player }) as Player,
      save: (player: Player) => {
        stored = { ...player };
        return Promise.resolve(player);
      },
      delete: () => {
        const affected = stored ? 1 : 0;
        stored = null;
        return Promise.resolve({ affected });
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlayersService,
        ScoresService,
        SyncService,
        BadgesService,
        SyncStateService,
        { provide: getRepositoryToken(Player), useValue: repository },
        {
          provide: getRepositoryToken(PlayerScores),
          useValue: {
            find: () => Promise.resolve([...scoreRows.values()]),
            findOneBy: ({ playerId }: { playerId: number }) =>
              Promise.resolve(scoreRows.get(playerId) ?? null),
            existsBy: ({ playerId }: { playerId: number }) =>
              Promise.resolve(scoreRows.has(playerId)),
            save: (row: PlayerScores) => {
              scoreRows.set(row.playerId, row);
              return Promise.resolve(row);
            },
            delete: ({ playerId }: { playerId: number }) => {
              scoreRows.delete(playerId);
              return Promise.resolve({});
            },
          },
        },
        {
          provide: getRepositoryToken(StarRating),
          useValue: {
            findBy: () => Promise.resolve([]),
            save: (row: StarRating) => Promise.resolve(row),
          },
        },
        {
          provide: getRepositoryToken(SyncState),
          useValue: {
            findOneBy: () =>
              Promise.resolve(syncStateRow && { ...syncStateRow }),
            save: (row: SyncState) => {
              syncStateRow = { ...row };
              return Promise.resolve(row);
            },
          },
        },
        {
          provide: getRepositoryToken(HiddenBadge),
          useValue: { find: () => Promise.resolve(hiddenBadges) },
        },
        { provide: SnapshotService, useValue: snapshotService },
        { provide: OsuApiService, useValue: osuApi },
        {
          provide: TournamentsService,
          useValue: {
            syncProfiles: () => Promise.resolve(),
            hasMissingProfiles: () => Promise.resolve(false),
          },
        },
        {
          provide: LegacyService,
          useValue: { getSnapshot: () => null },
        },
      ],
    }).compile();

    players = module.get(PlayersService);
    scores = module.get(ScoresService);
    sync = module.get(SyncService);
    badges = module.get(BadgesService);
    syncState = module.get(SyncStateService);
  });

  afterEach(() => jest.useRealTimers());

  it('counts only the playcount of the vote year', async () => {
    osuApi.getUser.mockResolvedValue(osuUser(6_000));
    const player = await players.addPlayer('1');
    expect(player.yearPlayCount).toBe(6_000);
    expect(player.votable).toBe(true);
  });

  it('keeps only the badges awarded during the vote year', async () => {
    osuApi.getUser.mockResolvedValue(osuUser(6_000));
    const player = await players.addPlayer('1');
    expect(player.badges).toEqual([
      {
        awardedAt: '2026-03-01T00:00:00Z',
        description: 'French Tournament 2026 Winner',
        imageUrl: 'ft@2x.png',
        url: 'https://osu.ppy.sh/community/forums/topics/1',
      },
    ]);
  });

  it('makes a player under 5000 playcount ineligible', async () => {
    osuApi.getUser.mockResolvedValue(osuUser(4_999));
    const player = await players.addPlayer('1');
    expect(player.eligible).toBe(false);
    expect(player.votable).toBe(false);
    expect(player.ineligibilityReasons[0]).toContain('5000');
  });

  it('lets an admin override the playcount rule, kept across refreshes', async () => {
    osuApi.getUser.mockResolvedValue(osuUser(4_999));
    await players.addPlayer('1');
    await players.updatePlayer(1, { eligible: true });
    const refreshed = await players.addPlayer('1');
    expect(refreshed.eligibilityOverridden).toBe(true);
    expect(refreshed.votable).toBe(true);
  });

  it('goes back to the playcount rule when the override is removed', async () => {
    osuApi.getUser.mockResolvedValue(osuUser(4_999));
    await players.addPlayer('1');
    await players.updatePlayer(1, { eligible: true });
    const player = await players.updatePlayer(1, { eligible: null });
    expect(player.eligibilityOverridden).toBe(false);
    expect(player.votable).toBe(false);
  });

  it('ranks the plays of the vote year by pp after a sync', async () => {
    osuApi.getUser.mockResolvedValue(osuUser(6_000));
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
    await players.addPlayer('1');
    await sync.syncAll();
    const top = await scores.getTopScores();
    expect(top.map((score) => score.id)).toEqual([3, 2]);
    expect(top[0].player).toMatchObject({ id: 1 });
  });

  describe('skips the plays that cannot have changed', () => {
    const hoursAgo = (hours: number) =>
      new Date(Date.now() - hours * 3_600_000).toISOString();
    const profile = (playCount: number, lastVisit: string | null): OsuUser => {
      const user = osuUser(6_000);
      return {
        ...user,
        last_visit: lastVisit,
        statistics: { ...user.statistics, play_count: playCount },
      };
    };
    // The types of plays fetched by a sync that finds this profile.
    const fetchedWith = async (user: OsuUser) => {
      osuApi.getUser.mockResolvedValue(user);
      osuApi.getUserScores.mockClear();
      await sync.syncAll();
      return osuApi.getUserScores.mock.calls.map((call: unknown[]) => call[1]);
    };

    beforeEach(async () => {
      osuApi.getUser.mockResolvedValue(profile(100, hoursAgo(10)));
      osuApi.getUserScores.mockResolvedValue([
        osuScore(1, 500, '2026-02-01T10:00:00Z'),
      ]);
      await players.addPlayer('1');
      await scores.getScores(1);
    });

    it('fetches nothing for a player who was not online', async () => {
      expect(await fetchedWith(profile(100, hoursAgo(10)))).toEqual([]);
      expect((await scores.getScores(1)).best).toHaveLength(1);
    });

    it('fetches only the pins of a player online without playing', async () => {
      expect(await fetchedWith(profile(100, hoursAgo(0)))).toEqual(['pinned']);
      expect((await scores.getScores(1)).best).toHaveLength(1);
    });

    it('fetches the pins of a player who hides their last visit', async () => {
      expect(await fetchedWith(profile(100, null))).toEqual(['pinned']);
    });

    it('fetches the best plays once the playcount changes', async () => {
      expect(await fetchedWith(profile(101, hoursAgo(10)))).toEqual(['best']);
      expect(await fetchedWith(profile(101, hoursAgo(10)))).toEqual([]);
    });

    it('fetches the best plays again when the last fetch failed', async () => {
      osuApi.getUserScores.mockRejectedValueOnce(new Error('osu! down'));
      await fetchedWith(profile(101, hoursAgo(10)));
      expect(await fetchedWith(profile(101, hoursAgo(10)))).toEqual(['best']);
    });

    it('fetches a play again while its star rating is missing', async () => {
      scoreRows.get(1)!.best[0].mods = ['DT'];
      expect(await fetchedWith(profile(100, hoursAgo(10)))).toEqual(['best']);
    });

    it('fetches everything for a restricted player, then once back', async () => {
      stored!.isRestricted = true;
      const restricted = { ...profile(100, hoursAgo(10)), is_restricted: true };
      expect(await fetchedWith(restricted)).toEqual(['pinned', 'best']);
      expect(await fetchedWith(profile(100, hoursAgo(10)))).toEqual([
        'pinned',
        'best',
      ]);
    });

    it('fetches everything at the final sync', async () => {
      osuApi.getUser.mockResolvedValue(profile(100, hoursAgo(10)));
      osuApi.getUserScores.mockClear();
      await sync.freeze();
      expect(osuApi.getUserScores).toHaveBeenCalledTimes(2);
    });
  });

  it('serves the top plays a page at a time', async () => {
    osuApi.getUser.mockResolvedValue(osuUser(6_000));
    osuApi.getUserScores.mockImplementation((_id: number, type: string) =>
      Promise.resolve(
        type === 'best'
          ? [1, 2, 3].map((id) =>
              osuScore(id, 1000 - id, '2026-02-01T10:00:00Z'),
            )
          : [],
      ),
    );
    await players.addPlayer('1');
    await sync.syncAll();
    const page = await scores.getTopScoresPage(1, 1);
    expect(page.items.map((score) => score.id)).toEqual([2]);
    expect(page.total).toBe(3);
  });

  it('gives hit counts and the map max combo', async () => {
    osuApi.getUser.mockResolvedValue(osuUser(6_000));
    osuApi.getUserScores.mockResolvedValue([
      osuScore(1, 500, '2026-02-01T10:00:00Z'),
    ]);
    await players.addPlayer('1');
    const { best } = await scores.getScores(1);
    expect(best[0]).toMatchObject({
      count300: 900,
      count100: 20,
      count50: 2,
      countMiss: 1,
      mapMaxCombo: 1223,
    });
  });

  it('fetches the star rating once per map and mods, only for mods that change it, after storing the plays', async () => {
    osuApi.getUser.mockResolvedValue(osuUser(6_000));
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
    await players.addPlayer('1');
    // Stored first with the nomod rating, fixed once fetched.
    const first = await scores.getScores(1);
    expect(first.best.map((score) => score.beatmap.starRating)).toEqual([6, 6]);
    await new Promise((resolve) => setImmediate(resolve));
    const { best, pinned } = await scores.getScores(1);
    expect(best.map((score) => score.beatmap.starRating)).toEqual([8.5, 6]);
    expect(pinned[0].beatmap.starRating).toBe(8.5);
    expect(osuApi.getBeatmapAttributes).toHaveBeenCalledTimes(1);
    expect(osuApi.getBeatmapAttributes).toHaveBeenCalledWith(1, [
      { acronym: 'DT' },
      { acronym: 'HD' },
    ]);
  });

  it('leaves out the badges an admin hid', async () => {
    const badge = (imageUrl: string) => ({
      awarded_at: '2026-01-31T00:00:00Z',
      description: imageUrl,
      image_url: imageUrl,
      url: null,
    });
    osuApi.getUser.mockResolvedValue({
      ...osuUser(6_000),
      badges: [badge('late-2025-tournament'), badge('2026-tournament')],
    });
    await players.addPlayer('1');
    hiddenBadges = [{ imageUrl: 'late-2025-tournament' }];
    const [player] = await players.getPlayers();
    expect(player.badges.map((b) => b.imageUrl)).toEqual(['2026-tournament']);
    const site = await badges.getBadges();
    expect(site.map((b) => b.imageUrl)).toEqual(['2026-tournament']);
    const admin = await badges.getBadges(true);
    expect(admin.map((b) => [b.imageUrl, b.hidden])).toEqual([
      ['late-2025-tournament', true],
      ['2026-tournament', false],
    ]);
  });

  describe('world top 10 000', () => {
    const ranked = (globalRank: number | null): OsuUser => {
      const user = osuUser(6_000);
      return {
        ...user,
        statistics: { ...user.statistics, global_rank: globalRank },
      };
    };

    it('refuses to add a player outside it, or without a rank', async () => {
      osuApi.getUser.mockResolvedValue(ranked(10_001));
      await expect(players.addPlayer('1')).rejects.toThrow(BadRequestException);
      osuApi.getUser.mockResolvedValue(ranked(null));
      await expect(players.addPlayer('1')).rejects.toThrow(BadRequestException);
      expect(stored).toBeNull();
    });

    it('removes a player who dropped out of it at the next sync', async () => {
      osuApi.getUser.mockResolvedValue(ranked(10_000));
      await players.addPlayer('1');
      await sync.syncAll();
      expect(stored).not.toBeNull();
      expect(scoreRows.has(1)).toBe(true);

      osuApi.getUser.mockResolvedValue(ranked(12_345));
      osuApi.getUserScores.mockClear();
      syncStateRow = null;
      await sync.syncAll();
      expect(stored).toBeNull();
      expect(scoreRows.has(1)).toBe(false);
      // Removed before its plays were fetched.
      expect(osuApi.getUserScores).not.toHaveBeenCalled();
    });

    it('leaves it out of the FR ranking import', async () => {
      osuApi.getCountryRanking.mockResolvedValue([
        { pp: 9000, global_rank: 9_999, user: { id: 1 } },
        { pp: 8000, global_rank: 10_500, user: { id: 2 } },
      ]);
      osuApi.getUser.mockResolvedValue(ranked(9_999));
      osuApi.getUser.mockClear();
      const imported = await players.importFromRanking(2);
      expect(imported).toHaveLength(1);
      expect(osuApi.getUser).toHaveBeenCalledTimes(1);
      expect(osuApi.getUser).toHaveBeenCalledWith(1);
    });
  });

  it('serves stored plays without calling the osu! API', async () => {
    osuApi.getUser.mockResolvedValue(osuUser(6_000));
    osuApi.getUserScores.mockResolvedValue([
      osuScore(1, 500, '2026-02-01T10:00:00Z'),
    ]);
    await players.addPlayer('1');
    await scores.getScores(1);
    osuApi.getUserScores.mockClear();
    const { best } = await scores.getScores(1);
    expect(best).toHaveLength(1);
    expect(osuApi.getUserScores).not.toHaveBeenCalled();
  });

  describe('at the freeze', () => {
    const freezeTime = () => jest.setSystemTime(DATA_FREEZE_AT);

    it('refuses to add or refresh players', async () => {
      freezeTime();
      await expect(players.addPlayer('1')).rejects.toThrow(ConflictException);
      await expect(sync.refreshAll()).rejects.toThrow(ConflictException);
    });

    it('runs one final sync, writes the snapshot, then never syncs again', async () => {
      osuApi.getUser.mockResolvedValue(osuUser(6_000));
      await players.addPlayer('1');
      osuApi.getUser.mockClear();
      osuApi.getUserScores.mockClear();

      freezeTime();
      await sync.tick();
      expect(osuApi.getUser).toHaveBeenCalledTimes(1);
      expect(snapshotService.exportPlayers).toHaveBeenCalledTimes(1);
      expect(syncStateRow?.frozenAt).toBeInstanceOf(Date);

      await sync.tick();
      await sync.syncAll();
      expect(osuApi.getUser).toHaveBeenCalledTimes(1);
      expect(snapshotService.exportPlayers).toHaveBeenCalledTimes(1);
      expect((await syncState.getStatus()).frozenAt).toBeInstanceOf(Date);
    });

    it('retries the final sync when osu! rate limits it', async () => {
      osuApi.getUser.mockResolvedValue(osuUser(6_000));
      await players.addPlayer('1');

      freezeTime();
      osuApi.getUser.mockRejectedValueOnce(
        new OsuRateLimitedError(new Date(Date.now() + 60_000)),
      );
      await sync.tick();
      // Frozen (nothing else syncs), but not done: no snapshot yet.
      expect(syncState.isFrozen()).toBe(true);
      expect(syncStateRow?.frozenAt ?? null).toBeNull();
      expect(snapshotService.exportPlayers).not.toHaveBeenCalled();

      await sync.tick();
      expect(syncStateRow?.frozenAt).toBeInstanceOf(Date);
      expect(snapshotService.exportPlayers).toHaveBeenCalledTimes(1);
    });

    it('freezes right away from the admin switch, and unfreezes', async () => {
      osuApi.getUser.mockResolvedValue(osuUser(6_000));
      await players.addPlayer('1');
      osuApi.getUser.mockClear();

      const status = await sync.updateFreeze({ frozen: true });
      expect(status.frozen).toBe(true);
      await expect(players.addPlayer('1')).rejects.toThrow(ConflictException);
      // The final sync, in the background.
      await new Promise((resolve) => setImmediate(resolve));
      await sync.tick();
      expect(snapshotService.exportPlayers).toHaveBeenCalledTimes(1);
      expect(syncStateRow?.frozenAt).toBeInstanceOf(Date);

      const unfrozen = await sync.updateFreeze({ frozen: false });
      expect(unfrozen).toMatchObject({
        frozen: false,
        frozenAt: null,
        freezeAt: null,
      });
      await sync.tick();
      expect(snapshotService.exportPlayers).toHaveBeenCalledTimes(1);
      await expect(players.addPlayer('1')).resolves.toBeDefined();
    });

    it('freezes at the date an admin sets', async () => {
      const at = new Date(Date.now() + 60_000);
      expect(await sync.updateFreeze({ freezeAt: at })).toMatchObject({
        freezeAt: at,
        frozen: false,
      });
      jest.setSystemTime(at);
      expect((await syncState.getStatus()).frozen).toBe(true);
      await sync.tick();
      expect(syncStateRow?.frozenAt).toBeInstanceOf(Date);
    });
  });
});
