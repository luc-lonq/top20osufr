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
  UseGuards,
} from '@nestjs/common';
import { AdminGuard } from '../auth/auth.guard';
import type {
  AddPlayerDto,
  ImportPlayersDto,
  PlayerDto,
  PlayerScoresDto,
  UpdatePlayerDto,
} from './dto/player.dto';
import { PlayersService } from './players.service';

@Controller('players')
export class PlayersController {
  constructor(private readonly playersService: PlayersService) {}

  @Get()
  getPlayers(): Promise<PlayerDto[]> {
    return this.playersService.getPlayers();
  }

  @Get(':id')
  getPlayer(@Param('id', ParseIntPipe) id: number): Promise<PlayerDto> {
    return this.playersService.getPlayer(id);
  }

  @Get(':id/scores')
  getScores(@Param('id', ParseIntPipe) id: number): Promise<PlayerScoresDto> {
    return this.playersService.getScores(id);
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
  refreshAll(): Promise<PlayerDto[]> {
    return this.playersService.refreshAll();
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
