import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { SessionUser } from '../auth/session-user';
import { PlayersService } from '../players/players.service';
import { Ballot } from './ballot.entity';
import { VoteSettings } from './vote-settings.entity';
import { BallotEntryDto } from './dto/vote.dto';
import { VotesService } from './votes.service';

const voter: SessionUser = {
  id: 1,
  username: 'voter',
  countryCode: 'FR',
  avatarUrl: '',
  playCount: 50_000,
  isAdmin: false,
  canVote: true,
  voteBlockers: [],
};

// Every place filled: the only valid shape.
const fullBallot: BallotEntryDto[] = [
  10, 9, 8, 8, 7, 7, 6, 6, 5, 5, 4, 4, 4, 3, 3, 3, 2, 2, 2, 2,
].map((points, i) => ({ playerId: 100 + i, points }));

describe('VotesService', () => {
  let service: VotesService;
  const lock = jest.fn().mockResolvedValue([]);
  const repository = {
    manager: {
      transaction: (run: (manager: unknown) => Promise<unknown>) =>
        run({ query: lock, getRepository: () => repository }),
    },
    findOneBy: jest.fn().mockResolvedValue(null),
    find: jest.fn(),
    create: jest.fn((ballot: Partial<Ballot>) => ballot),
    save: jest.fn((ballot: Partial<Ballot>) =>
      Promise.resolve({ id: 1, ...ballot }),
    ),
    createQueryBuilder: () => ({
      delete: () => ({
        from: () => ({ execute: () => Promise.resolve({ affected: 3 }) }),
      }),
    }),
  };
  // The vote settings row: open, unless a test starts without it.
  let settings: VoteSettings | null;
  const settingsRepository = {
    findOneBy: () => Promise.resolve(settings),
    save: (row: VoteSettings) => {
      settings = row;
      return Promise.resolve(row);
    },
  };

  beforeEach(async () => {
    settings = {
      id: 'main',
      open: true,
      openAt: null,
      closeAt: null,
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VotesService,
        { provide: getRepositoryToken(Ballot), useValue: repository },
        {
          provide: getRepositoryToken(VoteSettings),
          useValue: settingsRepository,
        },
        {
          provide: PlayersService,
          useValue: {
            getPlayers: () =>
              Promise.resolve([
                { id: 100, username: 'alice', avatarUrl: 'a.png' },
                { id: 101, username: 'bob', avatarUrl: 'b.png' },
              ]),
            getVotablePlayerIds: () =>
              Promise.resolve(
                new Set(Array.from({ length: 30 }, (_, i) => 100 + i)),
              ),
          },
        },
      ],
    }).compile();

    service = module.get<VotesService>(VotesService);
  });

  it('accepts a full 20-player ballot', async () => {
    const ballot = await service.submitBallot(voter, fullBallot);
    expect(ballot.entries).toHaveLength(20);
  });

  it('locks the voter before reading their ballot, so parallel submits cannot add up', async () => {
    lock.mockClear();
    repository.findOneBy.mockClear();
    await service.submitBallot(voter, fullBallot);
    expect(lock).toHaveBeenCalledWith(
      expect.stringContaining('pg_advisory_xact_lock'),
      [voter.id],
    );
    expect(lock.mock.invocationCallOrder[0]).toBeLessThan(
      repository.findOneBy.mock.invocationCallOrder[0],
    );
  });

  it('saves an unfinished ballot, marked incomplete', async () => {
    const saved = await service.submitBallot(voter, fullBallot.slice(0, 3));
    expect(saved.entries).toHaveLength(3);
    expect(saved.complete).toBe(false);
    expect((await service.submitBallot(voter, fullBallot)).complete).toBe(true);
  });

  it('rejects a tier with too many players', async () => {
    const entries = [...fullBallot, { playerId: 120, points: 10 }];
    await expect(service.submitBallot(voter, entries)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects the same player twice', async () => {
    // Last place given to the first player again.
    const entries = [...fullBallot.slice(0, -1), { playerId: 100, points: 2 }];
    await expect(service.submitBallot(voter, entries)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects a player who cannot receive votes', async () => {
    const entries = [...fullBallot.slice(0, -1), { playerId: 999, points: 2 }];
    await expect(service.submitBallot(voter, entries)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects a voter who cannot vote', async () => {
    await expect(
      service.submitBallot(
        { ...voter, canVote: false, voteBlockers: ['nope'] },
        fullBallot,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('keeps an excluded ballot excluded when the voter sends it again, without telling them', async () => {
    const excluded = { id: 7, voterId: voter.id, excluded: true, entries: [] };
    repository.findOneBy
      .mockResolvedValueOnce(excluded)
      .mockResolvedValueOnce(excluded);
    const saved = await service.submitBallot(voter, fullBallot);
    expect(repository.save).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: 7, excluded: true }),
    );
    expect(saved.id).toBe(7);
    expect(saved).not.toHaveProperty('excluded');
    expect(await service.getBallot(voter.id)).not.toHaveProperty('excluded');
    expect(saved.entries).toHaveLength(20);
  });

  it('keeps the voter’s order within a tier, whatever order the entries load in', async () => {
    repository.findOneBy.mockResolvedValueOnce({
      id: 7,
      voterId: voter.id,
      entries: [
        { id: 4, playerId: 104, points: 8 },
        { id: 1, playerId: 101, points: 10 },
        { id: 3, playerId: 103, points: 8 },
        { id: 2, playerId: 102, points: 9 },
      ],
    });
    const ballot = await service.getBallot(voter.id);
    expect(ballot?.entries.map((entry) => entry.playerId)).toEqual([
      101, 102, 103, 104,
    ]);
  });

  it('rejects entries that are not objects', async () => {
    await expect(
      service.submitBallot(voter, [null] as unknown as BallotEntryDto[]),
    ).rejects.toThrow(BadRequestException);
  });

  it('is closed until opened, then refuses ballots once an admin closes it', async () => {
    settings = null;
    expect(await service.getStatus()).toEqual({
      open: false,
      openAt: null,
      closeAt: null,
    });
    await service.updateStatus({ open: true });
    expect(await service.getStatus()).toEqual({
      open: true,
      openAt: null,
      closeAt: null,
    });
    await service.updateStatus({ open: false });
    expect(await service.getStatus()).toMatchObject({ open: false });
    await expect(service.submitBallot(voter, fullBallot)).rejects.toThrow(
      ForbiddenException,
    );
    await service.updateStatus({ open: true });
    await expect(service.submitBallot(voter, fullBallot)).resolves.toBeTruthy();
  });

  it('closes by itself at the close date', async () => {
    const closeAt = new Date(Date.now() + 60_000);
    await service.updateStatus({ closeAt });
    expect(await service.getStatus()).toEqual({
      open: true,
      openAt: null,
      closeAt,
    });
    jest.spyOn(Date, 'now').mockReturnValue(closeAt.getTime());
    expect((await service.getStatus()).open).toBe(false);
    await expect(service.submitBallot(voter, fullBallot)).rejects.toThrow(
      ForbiddenException,
    );
    // Reopened by an admin: the past date is dropped.
    expect(await service.updateStatus({ open: true })).toEqual({
      open: true,
      openAt: null,
      closeAt: null,
    });
    jest.restoreAllMocks();
  });

  it('stays closed when only a close date is set', async () => {
    await service.updateStatus({ open: false });
    const closeAt = new Date(Date.now() + 60_000);
    expect(await service.updateStatus({ closeAt })).toEqual({
      open: false,
      openAt: null,
      closeAt,
    });
  });

  it('opens by itself at the open date, then an admin can close it', async () => {
    await service.updateStatus({ open: false });
    const openAt = new Date(Date.now() + 60_000);
    expect((await service.updateStatus({ openAt })).open).toBe(false);
    jest.spyOn(Date, 'now').mockReturnValue(openAt.getTime());
    expect((await service.getStatus()).open).toBe(true);
    await expect(service.submitBallot(voter, fullBallot)).resolves.toBeTruthy();
    // Closed by an admin: the past date is dropped.
    expect(await service.updateStatus({ open: false })).toEqual({
      open: false,
      openAt: null,
      closeAt: null,
    });
    jest.restoreAllMocks();
  });

  it('refuses a close date before the open date', async () => {
    const openAt = new Date(Date.now() + 120_000);
    await service.updateStatus({ openAt });
    await expect(
      service.updateStatus({ closeAt: new Date(Date.now() + 60_000) }),
    ).rejects.toThrow(BadRequestException);
  });

  it('counts the points of the full ballots not excluded, ties broken by votes', async () => {
    // The other places go to players 200 and up, left out of the checks.
    const ballot = (excluded: boolean, entries: BallotEntryDto[]) => {
      const left = [...entries];
      return {
        excluded,
        entries: fullBallot.map(({ points }, i) => {
          const index = left.findIndex((entry) => entry.points === points);
          return index >= 0
            ? left.splice(index, 1)[0]
            : { playerId: 200 + i, points };
        }),
      };
    };
    repository.find.mockResolvedValueOnce([
      ballot(false, [
        { playerId: 100, points: 10 },
        { playerId: 101, points: 5 },
      ]),
      ballot(false, [
        { playerId: 101, points: 5 },
        { playerId: 102, points: 3 },
      ]),
      // A troll ballot: none of its points count.
      ballot(true, [
        { playerId: 102, points: 10 },
        { playerId: 100, points: 9 },
      ]),
      // Still being filled: none of its points count either.
      { excluded: false, entries: [{ playerId: 102, points: 10 }] },
    ]);
    const { countedBallots, excludedBallots, incompleteBallots, results } =
      await service.getResults();
    expect({ countedBallots, excludedBallots, incompleteBallots }).toEqual({
      countedBallots: 2,
      excludedBallots: 1,
      incompleteBallots: 1,
    });
    expect(results.filter((result) => result.playerId < 200)).toEqual([
      // 10 points each: bob has more votes.
      {
        playerId: 101,
        username: 'bob',
        avatarUrl: 'b.png',
        points: 10,
        votes: 2,
        pointsBreakdown: { 5: 2 },
      },
      {
        playerId: 100,
        username: 'alice',
        avatarUrl: 'a.png',
        points: 10,
        votes: 1,
        pointsBreakdown: { 10: 1 },
      },
      // Gone from the player list: shown by id.
      {
        playerId: 102,
        username: '#102',
        avatarUrl: '',
        points: 3,
        votes: 1,
        pointsBreakdown: { 3: 1 },
      },
    ]);
  });

  it('deletes every ballot', async () => {
    expect(await service.clearBallots()).toEqual({ deleted: 3 });
  });
});
