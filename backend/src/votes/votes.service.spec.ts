import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { SessionUser } from '../auth/session-user';
import { PlayersService } from '../players/players.service';
import { Ballot } from './ballot.entity';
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

// One player per tier: the smallest valid ballot.
const minimalBallot: BallotEntryDto[] = [10, 9, 8, 7, 6, 5, 4, 3, 2].map(
  (points, i) => ({ playerId: 100 + i, points }),
);

describe('VotesService', () => {
  let service: VotesService;
  const repository = {
    findOneBy: jest.fn().mockResolvedValue(null),
    remove: jest.fn(),
    create: jest.fn((ballot: Partial<Ballot>) => ballot),
    save: jest.fn((ballot: Partial<Ballot>) =>
      Promise.resolve({ id: 1, ...ballot }),
    ),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VotesService,
        { provide: getRepositoryToken(Ballot), useValue: repository },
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

  it('accepts one player per tier', async () => {
    const ballot = await service.submitBallot(voter, minimalBallot);
    expect(ballot.entries).toHaveLength(9);
  });

  it('accepts a full 20-player ballot', async () => {
    const points = [
      10, 9, 8, 8, 7, 7, 6, 6, 5, 5, 4, 4, 4, 3, 3, 3, 2, 2, 2, 2,
    ];
    const entries = points.map((p, i) => ({ playerId: 100 + i, points: p }));
    const ballot = await service.submitBallot(voter, entries);
    expect(ballot.entries).toHaveLength(20);
  });

  it('rejects a ballot with an empty tier', async () => {
    await expect(
      service.submitBallot(voter, minimalBallot.slice(1)),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects a tier with too many players', async () => {
    const entries = [...minimalBallot, { playerId: 120, points: 10 }];
    await expect(service.submitBallot(voter, entries)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects the same player twice', async () => {
    const entries = [...minimalBallot, { playerId: 100, points: 2 }];
    await expect(service.submitBallot(voter, entries)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects a player who cannot receive votes', async () => {
    const entries = [...minimalBallot, { playerId: 999, points: 2 }];
    await expect(service.submitBallot(voter, entries)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects a voter who cannot vote', async () => {
    await expect(
      service.submitBallot(
        { ...voter, canVote: false, voteBlockers: ['nope'] },
        minimalBallot,
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
