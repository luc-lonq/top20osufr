import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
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
      // Auto-creates/updates tables from entities. Dev only: replace with migrations before prod.
      synchronize: true,
    }),
    AuthModule,
    LegacyModule,
    PlayersModule,
    TournamentsModule,
    VotesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
