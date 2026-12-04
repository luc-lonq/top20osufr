import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard } from '../auth/auth.guard';
import { parsePage } from '../common/pagination';
import type {
  AddPlayerDto,
  ImportPlayersDto,
  PageDto,
  PlayerDto,
  PlayerScoresDto,
  PreviousTopEntryDto,
  SyncStatusDto,
  UpdateFreezeDto,
  UpdatePlayerDto,
} from './dto/player.dto';
import { PlayersService } from './players.service';
import { ScoresService } from './scores.service';
import { SyncStateService } from './sync-state.service';
import { SyncService } from './sync.service';

@Controller('players')
export class PlayersController {
  constructor(
    private readonly playersService: PlayersService,
    private readonly scoresService: ScoresService,
    private readonly syncService: SyncService,
    private readonly syncState: SyncStateService,
  ) {}

  // The players by pp, 50 at a time as lists scroll. Filters:
  // votable=true, q (part of the username), ids=1,2,3 (those players).
  @Get()
  getPlayers(
    @Query('offset') offset?: string,
    @Query('limit') limit?: string,
    @Query('votable') votable?: string,
    @Query('q') search?: string,
    @Query('ids') ids?: string,
  ): Promise<PageDto<PlayerDto>> {
    const page = parsePage(offset, limit, 50);
    const idList = ids?.split(',').map(Number);
    if (idList?.some((id) => !Number.isInteger(id))) {
      throw new BadRequestException('ids must be osu! ids');
    }
    return this.playersService.getPlayersPage({
      ...page,
      votableOnly: votable === 'true',
      search: search?.trim() || undefined,
      ids: idList,
    });
  }

  @Get('sync-status')
  getSyncStatus(): Promise<SyncStatusDto> {
    return this.syncState.getStatus();
  }

  @Put('freeze')
  @UseGuards(AdminGuard)
  updateFreeze(@Body() body: UpdateFreezeDto): Promise<SyncStatusDto> {
    const update: { frozen?: boolean; freezeAt?: Date | null } = {};
    if (typeof body?.frozen === 'boolean') {
      update.frozen = body.frozen;
    }
    if (body?.freezeAt === null) {
      update.freezeAt = null;
    } else if (typeof body?.freezeAt === 'string') {
      const date = new Date(body.freezeAt);
      if (Number.isNaN(date.getTime())) {
        throw new BadRequestException('freezeAt must be an ISO date');
      }
      update.freezeAt = date;
    }
    return this.syncService.updateFreeze(update);
  }

  // Declared before ':id' so the path is not read as an id.
  @Get('previous-top')
  getPreviousTop(): Promise<PreviousTopEntryDto[]> {
    return this.playersService.getPreviousTop();
  }

  @Get(':id')
  getPlayer(@Param('id', ParseIntPipe) id: number): Promise<PlayerDto> {
    return this.playersService.getPlayer(id);
  }

  @Get(':id/scores')
  getScores(@Param('id', ParseIntPipe) id: number): Promise<PlayerScoresDto> {
    return this.scoresService.getScores(id);
  }

  @Post()
  @UseGuards(AdminGuard)
  addPlayer(@Body() body: AddPlayerDto): Promise<PlayerDto> {
    const user = typeof body?.user === 'string' ? body.user.trim() : '';
    if (!user) {
      throw new BadRequestException('user is required');
    }
    return this.playersService.addPlayer(user);
  }

  @Post('import')
  @UseGuards(AdminGuard)
  importPlayers(@Body() body: ImportPlayersDto): Promise<PlayerDto[]> {
    const count = Number(body?.count);
    if (!Number.isInteger(count) || count < 1 || count > 500) {
      throw new BadRequestException('count must be between 1 and 500');
    }
    return this.playersService.importFromRanking(count);
  }

  @Post('refresh')
  @UseGuards(AdminGuard)
  @HttpCode(204)
  refreshAll(): Promise<void> {
    return this.syncService.refreshAll();
  }

  @Patch(':id')
  @UseGuards(AdminGuard)
  updatePlayer(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdatePlayerDto,
  ): Promise<PlayerDto> {
    return this.playersService.updatePlayer(id, {
      eligible:
        typeof body?.eligible === 'boolean' || body?.eligible === null
          ? body.eligible
          : undefined,
      adminNote:
        typeof body?.adminNote === 'string' ? body.adminNote : undefined,
    });
  }

  @Delete(':id')
  @UseGuards(AdminGuard)
  @HttpCode(204)
  deletePlayer(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.playersService.deletePlayer(id);
  }
}
