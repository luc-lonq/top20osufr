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
  const repository = {
    findOneBy: jest.fn().mockResolvedValue(null),
    remove: jest.fn(),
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
  // The vote settings row, absent until an admin sets it.
  let settings: VoteSettings | null;
  const settingsRepository = {
    findOneBy: () => Promise.resolve(settings),
    save: (row: VoteSettings) => {
      settings = row;
      return Promise.resolve(row);
    },
  };

  beforeEach(async () => {
    settings = null;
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

  it('rejects a ballot with an empty place', async () => {
    await expect(
      service.submitBallot(voter, fullBallot.slice(0, -1)),
    ).rejects.toThrow(BadRequestException);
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

  it('is open until an admin closes it, then refuses ballots', async () => {
    expect(await service.getStatus()).toEqual({ open: true });
    await service.setOpen(false);
    expect(await service.getStatus()).toEqual({ open: false });
    await expect(service.submitBallot(voter, fullBallot)).rejects.toThrow(
      ForbiddenException,
    );
    await service.setOpen(true);
    await expect(service.submitBallot(voter, fullBallot)).resolves.toBeTruthy();
  });

  it('deletes every ballot', async () => {
    expect(await service.clearBallots()).toEqual({ deleted: 3 });
  });
});
