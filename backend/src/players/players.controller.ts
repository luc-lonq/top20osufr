import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { PlayersService } from './players.service';
import { Player } from './player.entity';
import { PlayerDto } from './dto/player.dto';

@Controller('players')
export class PlayersController {
  constructor(private readonly playersService: PlayersService) { }

  @Get()
  getPlayers(): Promise<Player[]> {
    return this.playersService.getPlayers();
  }

  @Get(':id')
  getPlayerById(@Param('id', ParseIntPipe) id: number): Promise<Player> {
    return this.playersService.getPlayerById(id);
  }

  @Post()
  createPlayer(@Body() body: PlayerDto): Promise<Player> {
    return this.playersService.createPlayer(body.name);
  }

  @Put(':id')
  updatePlayer(@Param('id', ParseIntPipe) id: number, @Body() body: PlayerDto): Promise<Player> {
    return this.playersService.updatePlayer(id, body.name);
  }

  @Delete(':id')
  @HttpCode(204)
  deletePlayer(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.playersService.deletePlayer(id);
  }
}
