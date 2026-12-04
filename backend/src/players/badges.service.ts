import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AdminBadgeDto } from './dto/player.dto';
import { HiddenBadge } from './hidden-badge.entity';
import { Player } from './player.entity';

// The badges the players won during the vote year, and those an admin hid.
@Injectable()
export class BadgesService {
  constructor(
    @InjectRepository(Player)
    private readonly playersRepository: Repository<Player>,
    @InjectRepository(HiddenBadge)
    private readonly hiddenBadgesRepository: Repository<HiddenBadge>,
  ) {}

  // The players' badges with who won them, the latest first. The site
  // gets the French players' visible badges; the admin every badge.
  async getBadges(admin = false): Promise<AdminBadgeDto[]> {
    const [players, hidden] = await Promise.all([
      this.playersRepository.find(),
      this.hiddenBadges(),
    ]);
    const badges = new Map<string, AdminBadgeDto>();
    for (const player of players) {
      if (!admin && player.countryCode !== 'FR') {
        continue;
      }
      for (const badge of player.badges) {
        if (!admin && hidden.has(badge.imageUrl)) {
          continue;
        }
        const winner = {
          id: player.id,
          username: player.username,
          avatarUrl: player.avatarUrl,
          countryCode: player.countryCode,
        };
        const known = badges.get(badge.imageUrl);
        if (known) {
          known.winners.push(winner);
        } else {
          badges.set(badge.imageUrl, {
            ...badge,
            hidden: hidden.has(badge.imageUrl),
            winners: [winner],
          });
        }
      }
    }
    return [...badges.values()].sort((a, b) =>
      b.awardedAt.localeCompare(a.awardedAt),
    );
  }

  async setBadgeHidden(
    imageUrl: string,
    hidden: boolean,
  ): Promise<AdminBadgeDto[]> {
    if (hidden) {
      await this.hiddenBadgesRepository.save({ imageUrl });
    } else {
      await this.hiddenBadgesRepository.delete({ imageUrl });
    }
    return this.getBadges(true);
  }

  // Image urls of the hidden badges.
  async hiddenBadges(): Promise<Set<string>> {
    const rows = await this.hiddenBadgesRepository.find();
    return new Set(rows.map((row) => row.imageUrl));
  }
}
