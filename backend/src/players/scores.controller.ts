import { Controller, Get } from '@nestjs/common';
import type { TopScoreDto } from './dto/player.dto';
import { PlayersService } from './players.service';

@Controller('scores')
export class ScoresController {
  constructor(private readonly playersService: PlayersService) {}

  // The 200 best plays, best first; the page reveals them a few at a time.
  @Get()
  getTopScores(): Promise<TopScoreDto[]> {
    return this.playersService.getTopScores();
  }
}
