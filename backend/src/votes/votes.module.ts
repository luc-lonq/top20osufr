import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlayersModule } from '../players/players.module';
import { Ballot, BallotEntry } from './ballot.entity';
import { VotesController } from './votes.controller';
import { VotesService } from './votes.service';

@Module({
  imports: [TypeOrmModule.forFeature([Ballot, BallotEntry]), PlayersModule],
  controllers: [VotesController],
  providers: [VotesService],
})
export class VotesModule {}
