import { Controller, Get, Query } from '@nestjs/common';
import { parsePage } from '../common/pagination';
import type { PageDto, TopScoreDto } from './dto/player.dto';
import { PlayersService } from './players.service';

@Controller('scores')
export class ScoresController {
  constructor(private readonly playersService: PlayersService) {}

  // The best plays, best first, 50 at a time as the page scrolls.
  @Get()
  getTopScores(
    @Query('offset') offset?: string,
    @Query('limit') limit?: string,
  ): Promise<PageDto<TopScoreDto>> {
    const page = parsePage(offset, limit, 50);
    return this.playersService.getTopScoresPage(page.offset, page.limit);
  }
}
