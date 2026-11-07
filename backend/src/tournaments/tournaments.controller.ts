import { Controller, Get } from '@nestjs/common';
import type { TournamentDto, WorldCupDto } from './tournaments.service';
import { TournamentsService } from './tournaments.service';

@Controller('tournaments')
export class TournamentsController {
  constructor(private readonly tournamentsService: TournamentsService) {}

  @Get()
  getTournaments(): Promise<TournamentDto[]> {
    return this.tournamentsService.getTournaments();
  }

  @Get('world-cups')
  getWorldCups(): Promise<WorldCupDto[]> {
    return this.tournamentsService.getWorldCups();
  }
}
