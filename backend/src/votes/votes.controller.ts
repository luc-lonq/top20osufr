import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard, AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { SessionUser } from '../auth/session-user';
import { parsePage } from '../common/pagination';
import { POINT_TIERS } from '../common/vote-rules';
import type { PageDto } from '../players/dto/player.dto';
import type {
  AdminBallotDto,
  BallotDto,
  ResultsDto,
  SubmitBallotDto,
  UpdateVoteStatusDto,
  VoteStatusDto,
} from './dto/vote.dto';
import { VotesService } from './votes.service';

@Controller('votes')
export class VotesController {
  constructor(private readonly votesService: VotesService) {}

  @Get('tiers')
  getTiers(): typeof POINT_TIERS {
    return POINT_TIERS;
  }

  @Get('status')
  getStatus(): Promise<VoteStatusDto> {
    return this.votesService.getStatus();
  }

  @Put('status')
  @UseGuards(AdminGuard)
  setStatus(@Body() body: UpdateVoteStatusDto): Promise<VoteStatusDto> {
    const update: { open?: boolean; closeAt?: Date | null } = {};
    if (typeof body?.open === 'boolean') {
      update.open = body.open;
    }
    if (body?.closeAt === null) {
      update.closeAt = null;
    } else if (typeof body?.closeAt === 'string') {
      const date = new Date(body.closeAt);
      if (Number.isNaN(date.getTime())) {
        throw new BadRequestException('closeAt must be an ISO date');
      }
      update.closeAt = date;
    }
    return this.votesService.updateStatus(update);
  }

  @Delete('ballots')
  @UseGuards(AdminGuard)
  clearBallots(): Promise<{ deleted: number }> {
    return this.votesService.clearBallots();
  }

  @Get('me')
  @UseGuards(AuthGuard)
  getMyBallot(@CurrentUser() user: SessionUser): Promise<BallotDto | null> {
    return this.votesService.getBallot(user.id);
  }

  @Put('me')
  @UseGuards(AuthGuard)
  submitBallot(
    @CurrentUser() user: SessionUser,
    @Body() body: SubmitBallotDto,
  ): Promise<BallotDto> {
    return this.votesService.submitBallot(user, body?.entries);
  }

  @Get('ballots')
  @UseGuards(AdminGuard)
  getBallots(
    @Query('offset') offset?: string,
    @Query('limit') limit?: string,
  ): Promise<PageDto<AdminBallotDto>> {
    const page = parsePage(offset, limit, 50);
    return this.votesService.getBallots(page.offset, page.limit);
  }

  @Patch('ballots/:id')
  @UseGuards(AdminGuard)
  setExcluded(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { excluded: boolean },
  ): Promise<BallotDto> {
    return this.votesService.setExcluded(id, body?.excluded === true);
  }

  @Get('results')
  @UseGuards(AdminGuard)
  getResults(): Promise<ResultsDto> {
    return this.votesService.getResults();
  }
}
