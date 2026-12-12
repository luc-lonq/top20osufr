import {
  BadRequestException,
  Controller,
  Get,
  ParseIntPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard } from '../auth/auth.guard';
import type { PageDto } from '../players/dto/player.dto';
import { OsuApiRequest } from './osu-api-request.entity';
import { OsuApiService, OsuApiUsageBucket } from './osu-api.service';

function parseDate(value: string | undefined, name: string): Date {
  const date = new Date(value ?? '');
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException(`${name} must be an ISO date`);
  }
  return date;
}

// The requests the app sends to osu!, for the admin page.
@Controller('osu-api')
@UseGuards(AdminGuard)
export class OsuApiController {
  constructor(private readonly osuApi: OsuApiService) {}

  // Counts for the charts: since `since`, in buckets of `bucket` minutes.
  @Get('usage')
  getUsage(
    @Query('since') since: string,
    @Query('bucket', ParseIntPipe) bucket: number,
  ): Promise<OsuApiUsageBucket[]> {
    if (bucket < 1 || bucket > 24 * 60) {
      throw new BadRequestException('bucket must be 1 to 1440 minutes');
    }
    return this.osuApi.getUsage(parseDate(since, 'since'), bucket);
  }

  // The requests sent from `from` to `to` (excluded).
  @Get('requests')
  getRequests(
    @Query('from') from: string,
    @Query('to') to: string,
  ): Promise<PageDto<OsuApiRequest>> {
    return this.osuApi.getRequests(
      parseDate(from, 'from'),
      parseDate(to, 'to'),
    );
  }
}
