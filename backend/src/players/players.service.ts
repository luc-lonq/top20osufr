import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Player } from './player.entity';

@Injectable()
export class PlayersService {
  constructor(
    @InjectRepository(Player)
    private readonly playersRepository: Repository<Player>,
  ) { }

  getPlayers(): Promise<Player[]> {
    return this.playersRepository.find();
  }

  async getPlayerById(id: number): Promise<Player> {
    const player = await this.playersRepository.findOneBy({ id });
    if (!player) {
      throw new NotFoundException(`Player with ID: ${id} not found`);
    }
    return player;
  }

  createPlayer(name: string): Promise<Player> {
    return this.playersRepository.save(this.playersRepository.create({ name }));
  }

  async updatePlayer(id: number, name: string): Promise<Player> {
    const player = await this.getPlayerById(id);
    player.name = name;
    return this.playersRepository.save(player);
  }

  async deletePlayer(id: number): Promise<void> {
    const result = await this.playersRepository.delete(id);
    if (!result.affected) {
      throw new NotFoundException(`Player with ID: ${id} not found`);
    }
  }
}
