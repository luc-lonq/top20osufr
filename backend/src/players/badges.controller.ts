import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard } from '../auth/auth.guard';
import type { AdminBadgeDto, UpdateBadgeDto } from './dto/player.dto';
import { PlayersService } from './players.service';

@Controller('badges')
export class BadgesController {
  constructor(private readonly playersService: PlayersService) {}

  // The French players' visible badges, for the tournaments page.
  @Get()
  getBadges(): Promise<AdminBadgeDto[]> {
    return this.playersService.getBadges();
  }

  // Every badge of the players, hidden ones included.
  @Get('admin')
  @UseGuards(AdminGuard)
  getAdminBadges(): Promise<AdminBadgeDto[]> {
    return this.playersService.getBadges(true);
  }

  @Patch()
  @UseGuards(AdminGuard)
  updateBadge(@Body() body: UpdateBadgeDto): Promise<AdminBadgeDto[]> {
    if (
      typeof body?.imageUrl !== 'string' ||
      typeof body.hidden !== 'boolean'
    ) {
      throw new BadRequestException('imageUrl and hidden are required');
    }
    return this.playersService.setBadgeHidden(body.imageUrl, body.hidden);
  }
}
