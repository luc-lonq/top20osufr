import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlayersModule } from '../players/players.module';
import { Ballot, BallotEntry } from './ballot.entity';
import { VoteSettings } from './vote-settings.entity';
import { VotesController } from './votes.controller';
import { VotesService } from './votes.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Ballot, BallotEntry, VoteSettings]),
    PlayersModule,
  ],
  controllers: [VotesController],
  providers: [VotesService],
})
export class VotesModule {}
