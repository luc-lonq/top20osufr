import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LegacyModule } from '../legacy/legacy.module';
import { OsuApiModule } from '../osu-api/osu-api.module';
import { TournamentsModule } from '../tournaments/tournaments.module';
import { BadgesController } from './badges.controller';
import { BadgesService } from './badges.service';
import { HiddenBadge } from './hidden-badge.entity';
import { PlayersController } from './players.controller';
import { PlayersService } from './players.service';
import { ScoresController } from './scores.controller';
import { ScoresService } from './scores.service';
import { PlayerScores } from './player-scores.entity';
import { Player } from './player.entity';
import { SnapshotService } from './snapshot.service';
import { StarRating } from './star-rating.entity';
import { SyncState } from './sync-state.entity';
import { SyncStateService } from './sync-state.service';
import { SyncService } from './sync.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Player,
      PlayerScores,
      StarRating,
      SyncState,
      HiddenBadge,
    ]),
    OsuApiModule,
    LegacyModule,
    TournamentsModule,
  ],
  controllers: [PlayersController, ScoresController, BadgesController],
  providers: [
    SyncStateService,
    BadgesService,
    ScoresService,
    PlayersService,
    SyncService,
    SnapshotService,
  ],
  exports: [PlayersService, SyncStateService],
})
export class PlayersModule {}
