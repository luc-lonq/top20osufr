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
import { BadgesService } from './badges.service';

@Controller('badges')
export class BadgesController {
  constructor(private readonly badgesService: BadgesService) {}

  // The French players' visible badges, for the tournaments page.
  @Get()
  getBadges(): Promise<AdminBadgeDto[]> {
    return this.badgesService.getBadges();
  }

  // Every badge of the players, hidden ones included.
  @Get('admin')
  @UseGuards(AdminGuard)
  getAdminBadges(): Promise<AdminBadgeDto[]> {
    return this.badgesService.getBadges(true);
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
    return this.badgesService.setBadgeHidden(body.imageUrl, body.hidden);
  }
}
