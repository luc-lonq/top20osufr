import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LegacyModule } from '../legacy/legacy.module';
import { OsuApiModule } from '../osu-api/osu-api.module';
import { TournamentsModule } from '../tournaments/tournaments.module';
import { PlayersController } from './players.controller';
import { PlayersService } from './players.service';
import { ScoresController } from './scores.controller';
import { PlayerScores } from './player-scores.entity';
import { Player } from './player.entity';
import { SnapshotService } from './snapshot.service';
import { StarRating } from './star-rating.entity';
import { SyncState } from './sync-state.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Player, PlayerScores, StarRating, SyncState]),
    OsuApiModule,
    LegacyModule,
    TournamentsModule,
  ],
  controllers: [PlayersController, ScoresController],
  providers: [PlayersService, SnapshotService],
  exports: [PlayersService],
})
export class PlayersModule {}
