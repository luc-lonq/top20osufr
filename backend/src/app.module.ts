import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { LegacyModule } from './legacy/legacy.module';
import { PlayersModule } from './players/players.module';
import { TournamentsModule } from './tournaments/tournaments.module';
import { VotesModule } from './votes/votes.module';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DB_HOST ?? 'localhost',
      port: Number(process.env.DB_PORT ?? 5432),
      username: process.env.DB_USER ?? 'osufr',
      password: process.env.DB_PASSWORD ?? 'osufr',
      database: process.env.DB_NAME ?? 'osufr',
      autoLoadEntities: true,
      // Tables follow the entities at start: scripts/deploy.sh backs up first.
      // shortcut: a renamed field drops its column, add migrations if the schema keeps changing.
      synchronize: true,
    }),
    AuthModule,
    LegacyModule,
    PlayersModule,
    TournamentsModule,
    VotesModule,
  ],
})
export class AppModule {}
