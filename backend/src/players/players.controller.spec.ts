import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { LegacyService } from '../legacy/legacy.service';
import { OsuApiService } from '../osu-api/osu-api.service';
import { HiddenBadge } from './hidden-badge.entity';
import { PlayerScores } from './player-scores.entity';
import { Player } from './player.entity';
import { StarRating } from './star-rating.entity';
import { PlayersController } from './players.controller';
import { TournamentsService } from '../tournaments/tournaments.service';
import { PlayersService } from './players.service';
import { SnapshotService } from './snapshot.service';
import { SyncState } from './sync-state.entity';

describe('PlayersController', () => {
  let controller: PlayersController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PlayersController],
      providers: [
        PlayersService,
        { provide: getRepositoryToken(Player), useValue: {} },
        { provide: getRepositoryToken(StarRating), useValue: {} },
        { provide: getRepositoryToken(PlayerScores), useValue: {} },
        { provide: getRepositoryToken(SyncState), useValue: {} },
        { provide: getRepositoryToken(HiddenBadge), useValue: {} },
        { provide: SnapshotService, useValue: {} },
        { provide: OsuApiService, useValue: {} },
        {
          provide: TournamentsService,
          useValue: {
            syncProfiles: () => Promise.resolve(),
            hasMissingProfiles: () => Promise.resolve(false),
          },
        },
        { provide: LegacyService, useValue: {} },
        { provide: JwtService, useValue: {} },
      ],
    }).compile();

    controller = module.get<PlayersController>(PlayersController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
