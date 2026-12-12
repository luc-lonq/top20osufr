import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, ILike, In, Repository } from 'typeorm';
import { PREVIOUS_TOP_20, previousTopRank } from '../common/previous-top';
import {
  isInCandidateRank,
  MAX_CANDIDATE_GLOBAL_RANK,
  MIN_CANDIDATE_YEAR_PLAYCOUNT,
  VOTE_YEAR,
} from '../common/vote-rules';
import { LegacyService } from '../legacy/legacy.service';
import { OsuApiService, OsuUser } from '../osu-api/osu-api.service';
import { playerTournaments } from '../tournaments/player-tournaments';
import { playerWorldCups } from '../tournaments/world-cups-2026';
import { BadgesService } from './badges.service';
import {
  PageDto,
  PlayerDto,
  PreviousTopEntryDto,
  UpdatePlayerDto,
} from './dto/player.dto';
import { Player } from './player.entity';
import { ScoresService } from './scores.service';
import { SyncStateService } from './sync-state.service';

const RANKING_PAGE_SIZE = 50;

// The candidates: who they are, whether they can receive votes, and the
// admin's changes to the list.
@Injectable()
export class PlayersService {
  private readonly logger = new Logger(PlayersService.name);

  constructor(
    @InjectRepository(Player)
    private readonly playersRepository: Repository<Player>,
    private readonly scores: ScoresService,
    private readonly badges: BadgesService,
    private readonly syncState: SyncStateService,
    private readonly osuApi: OsuApiService,
    private readonly legacyService: LegacyService,
  ) {}

  async getPlayers(): Promise<PlayerDto[]> {
    const players = await this.playersRepository.find({
      order: { pp: 'DESC' },
    });
    const hidden = await this.badges.hiddenBadges();
    return players.map((player) => this.toDto(player, hidden));
  }

  // One page of the players, by pp. `votableOnly` keeps the players who
  // can receive votes (eligible and not restricted), `search` those whose
  // username contains it, `ids` only those players.
  async getPlayersPage(query: {
    offset: number;
    limit: number;
    votableOnly?: boolean;
    search?: string;
    ids?: number[];
  }): Promise<PageDto<PlayerDto>> {
    const where: FindOptionsWhere<Player> = {};
    if (query.votableOnly) {
      where.eligible = true;
      where.isRestricted = false;
    }
    if (query.search) {
      // % and _ are wildcards in LIKE: match them literally.
      where.username = ILike(`%${query.search.replace(/[\\%_]/g, '\\$&')}%`);
    }
    if (query.ids) {
      where.id = In(query.ids);
    }
    // By id too, so pages don't overlap between equal pp.
    const order = { pp: 'DESC', id: 'ASC' } as const;
    const [players, total] = await this.playersRepository.findAndCount({
      where,
      order,
      skip: query.offset,
      take: query.limit,
    });
    // Filtered by name or ids: the places come from the whole list.
    let places: Map<number, number> | undefined;
    if (query.search || query.ids) {
      const ranked = await this.playersRepository.find({
        select: { id: true },
        where: query.votableOnly ? { eligible: true, isRestricted: false } : {},
        order,
      });
      places = new Map(ranked.map((player, i) => [player.id, i + 1]));
    }
    const hidden = await this.badges.hiddenBadges();
    return {
      items: players.map((player, index) => ({
        ...this.toDto(player, hidden),
        position: places
          ? (places.get(player.id) ?? 0)
          : query.offset + index + 1,
      })),
      total,
    };
  }

  async getPlayer(id: number): Promise<PlayerDto> {
    return this.toDto(
      await this.findPlayer(id),
      await this.badges.hiddenBadges(),
    );
  }

  // Last year's top 20, with today's usernames where we have them.
  async getPreviousTop(): Promise<PreviousTopEntryDto[]> {
    const players = await this.playersRepository.findBy({
      id: In(PREVIOUS_TOP_20),
    });
    const byId = new Map(players.map((player) => [player.id, player]));
    return PREVIOUS_TOP_20.map((osuId, index) => {
      const player = byId.get(osuId);
      return {
        rank: index + 1,
        osuId,
        username:
          player?.username ??
          this.legacyService.getSnapshot(osuId)?.username ??
          String(osuId),
        avatarUrl: player?.avatarUrl ?? `https://a.ppy.sh/${osuId}`,
        isCandidate: player !== undefined,
      };
    });
  }

  async getVotablePlayerIds(): Promise<Set<number>> {
    const players = await this.playersRepository.find();
    return new Set(
      players.filter((p) => this.isVotable(p)).map((player) => player.id),
    );
  }

  // Adds a player by osu! id or username, or refreshes it if already there.
  // A new player's plays are fetched in the background, unless
  // `fetchScores` is false: the scheduler then fetches them within a minute.
  async addPlayer(user: string, fetchScores = true): Promise<PlayerDto> {
    this.syncState.assertNotFrozen();
    const osuUser = await this.osuApi.getUser(
      /^\d+$/.test(user) ? Number(user) : `@${user}`,
    );
    if (!isInCandidateRank(osuUser.statistics.global_rank)) {
      const rank = osuUser.statistics.global_rank;
      throw new BadRequestException(
        `${osuUser.username} n’est pas dans le top ${MAX_CANDIDATE_GLOBAL_RANK.toLocaleString('fr-FR')} mondial (${rank === null ? 'pas de rang' : `#${rank}`}).`,
      );
    }
    const player = await this.playersRepository.save(
      this.fromOsuUser(
        osuUser,
        await this.playersRepository.findOneBy({ id: osuUser.id }),
      ),
    );
    if (fetchScores && !(await this.scores.hasScores(player.id))) {
      this.scores
        .syncScores(player.id)
        .catch((error: unknown) =>
          this.logger.warn(
            `Could not fetch the plays of ${player.username}: ${String(error)}`,
          ),
        );
    }
    return this.toDto(player, await this.badges.hiddenBadges());
  }

  // Imports the top `count` players of the FR pp ranking, leaving out those
  // outside the world top 10 000. Players that are already in the list
  // keep their admin settings.
  async importFromRanking(count: number): Promise<PlayerDto[]> {
    this.syncState.assertNotFrozen();
    const ids: number[] = [];
    const pages = Math.ceil(count / RANKING_PAGE_SIZE);
    for (let page = 1; page <= pages; page++) {
      const ranking = await this.osuApi.getCountryRanking('FR', page);
      ids.push(
        ...ranking
          .filter((entry) => isInCandidateRank(entry.global_rank))
          .map((entry) => entry.user.id),
      );
      if (ranking.length < RANKING_PAGE_SIZE) {
        break;
      }
    }
    // All queued at once, so no plays request goes out in between.
    return Promise.all(
      ids.slice(0, count).map((id) => this.addPlayer(String(id), false)),
    );
  }

  async updatePlayer(id: number, update: UpdatePlayerDto): Promise<PlayerDto> {
    const player = await this.findPlayer(id);
    if (update.eligible === null) {
      player.eligibilityOverridden = false;
      player.eligible = meetsPlayCountRule(player);
    } else if (update.eligible !== undefined) {
      player.eligibilityOverridden = true;
      player.eligible = update.eligible;
    }
    if (update.adminNote !== undefined) {
      player.adminNote = update.adminNote;
    }
    return this.toDto(
      await this.playersRepository.save(player),
      await this.badges.hiddenBadges(),
    );
  }

  async deletePlayer(id: number): Promise<void> {
    const result = await this.playersRepository.delete(id);
    if (!result.affected) {
      throw new NotFoundException(`Player with ID: ${id} not found`);
    }
    await this.scores.deleteScores(id);
  }

  // Updates a player's profile from osu!. Returns false when the player
  // dropped out of the world top 10 000 and was removed.
  async refresh(player: Player): Promise<boolean> {
    try {
      const osuUser = await this.osuApi.getUser(player.id);
      if (!isInCandidateRank(osuUser.statistics.global_rank)) {
        await this.deletePlayer(player.id);
        this.logger.log(
          `Removed ${osuUser.username}: out of the world top ${MAX_CANDIDATE_GLOBAL_RANK} (${osuUser.statistics.global_rank ?? 'no rank'})`,
        );
        return false;
      }
      await this.playersRepository.save(this.fromOsuUser(osuUser, player));
      return true;
    } catch (error) {
      if (!(error instanceof NotFoundException)) {
        throw error;
      }
      // Restricted users disappear from the API. They stay in the list,
      // shown as restricted.
      player.isRestricted = true;
      await this.playersRepository.save(player);
      return true;
    }
  }

  private async findPlayer(id: number): Promise<Player> {
    const player = await this.playersRepository.findOneBy({ id });
    if (!player) {
      throw new NotFoundException(`Player with ID: ${id} not found`);
    }
    return player;
  }

  private fromOsuUser(osuUser: OsuUser, existing: Player | null): Player {
    const player = this.playersRepository.create({
      ...existing,
      id: osuUser.id,
      username: osuUser.username,
      countryCode: osuUser.country_code,
      avatarUrl: osuUser.avatar_url,
      coverUrl: osuUser.cover?.url ?? osuUser.cover_url ?? null,
      globalRank: osuUser.statistics.global_rank,
      countryRank: osuUser.statistics.country_rank,
      pp: osuUser.statistics.pp,
      playCount: osuUser.statistics.play_count,
      lastVisit: osuUser.last_visit ? new Date(osuUser.last_visit) : null,
      yearPlayCount: (osuUser.monthly_playcounts ?? [])
        .filter((month) => month.start_date.startsWith(`${VOTE_YEAR}-`))
        .reduce((sum, month) => sum + month.count, 0),
      isRestricted: osuUser.is_restricted ?? false,
      badges: (osuUser.badges ?? [])
        .filter((badge) => badge.awarded_at.startsWith(`${VOTE_YEAR}-`))
        .map((badge) => ({
          awardedAt: badge.awarded_at,
          description: badge.description,
          imageUrl: badge['image@2x_url'] ?? badge.image_url,
          url: badge.url || null,
        })),
    });
    if (!player.eligibilityOverridden) {
      player.eligible = meetsPlayCountRule(player);
    }
    return player;
  }

  private ineligibilityReasons(player: Player): string[] {
    const reasons: string[] = [];
    if (player.isRestricted) {
      reasons.push('Actuellement restricted');
    }
    if (!player.eligible) {
      if (player.adminNote) {
        reasons.push(player.adminNote);
      } else if (!meetsPlayCountRule(player)) {
        reasons.push(
          `Moins de ${MIN_CANDIDATE_YEAR_PLAYCOUNT} de playcount en ${VOTE_YEAR}`,
        );
      } else {
        reasons.push('Rendu inéligible par un admin');
      }
    }
    return reasons;
  }

  private isVotable(player: Player): boolean {
    return this.ineligibilityReasons(player).length === 0;
  }

  private toDto(player: Player, hiddenBadges: Set<string>): PlayerDto {
    const reasons = this.ineligibilityReasons(player);
    const snapshot = this.legacyService.getSnapshot(player.id);
    return {
      ...player,
      badges: player.badges.filter(
        (badge) => !hiddenBadges.has(badge.imageUrl),
      ),
      votable: reasons.length === 0,
      ineligibilityReasons: reasons,
      previous: snapshot && {
        globalRank: snapshot.globalRank,
        countryRank: snapshot.countryRank,
        pp: snapshot.pp,
        playCount: snapshot.playCount,
      },
      previousTopRank: previousTopRank(player.id),
      tournaments: playerTournaments(player.id),
      worldCups: playerWorldCups(player.id),
    };
  }
}

function meetsPlayCountRule(player: Player): boolean {
  return player.yearPlayCount >= MIN_CANDIDATE_YEAR_PLAYCOUNT;
}
