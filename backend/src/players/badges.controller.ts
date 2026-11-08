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
@UseGuards(AdminGuard)
export class BadgesController {
  constructor(private readonly playersService: PlayersService) {}

  // Every badge of the players, hidden ones included.
  @Get()
  getBadges(): Promise<AdminBadgeDto[]> {
    return this.playersService.getBadges();
  }

  @Patch()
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
