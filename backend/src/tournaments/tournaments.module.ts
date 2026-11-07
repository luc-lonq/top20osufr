import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OsuApiModule } from '../osu-api/osu-api.module';
import { Player } from '../players/player.entity';
import { TournamentPlayer } from './tournament-player.entity';
import { TournamentsController } from './tournaments.controller';
import { TournamentsService } from './tournaments.service';

@Module({
  imports: [TypeOrmModule.forFeature([TournamentPlayer, Player]), OsuApiModule],
  controllers: [TournamentsController],
  providers: [TournamentsService],
  exports: [TournamentsService],
})
export class TournamentsModule {}
