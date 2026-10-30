import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { LegacyService } from '../legacy/legacy.service';
import { OsuApiService } from '../osu-api/osu-api.service';
import { Player } from './player.entity';
import { StarRating } from './star-rating.entity';
import { PlayersController } from './players.controller';
import { PlayersService } from './players.service';

describe('PlayersController', () => {
  let controller: PlayersController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PlayersController],
      providers: [
        PlayersService,
        { provide: getRepositoryToken(Player), useValue: {} },
        { provide: getRepositoryToken(StarRating), useValue: {} },
        { provide: OsuApiService, useValue: {} },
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
