import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LegacyModule } from '../legacy/legacy.module';
import { OsuApiModule } from '../osu-api/osu-api.module';
import { PlayersController } from './players.controller';
import { PlayersService } from './players.service';
import { ScoresController } from './scores.controller';
import { Player } from './player.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Player]), OsuApiModule, LegacyModule],
  controllers: [PlayersController, ScoresController],
  providers: [PlayersService],
  exports: [PlayersService],
})
export class PlayersModule {}
