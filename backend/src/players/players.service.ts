import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { PREVIOUS_TOP_20, previousTopRank } from '../common/previous-top';
import { MIN_CANDIDATE_YEAR_PLAYCOUNT, VOTE_YEAR } from '../common/vote-rules';
import { LegacyService } from '../legacy/legacy.service';
import { OsuApiService, OsuScore, OsuUser } from '../osu-api/osu-api.service';
import {
  PlayerDto,
  PlayerScoresDto,
  PreviousTopEntryDto,
  ScoreDto,
  TopScoreDto,
  UpdatePlayerDto,
} from './dto/player.dto';
import { Player } from './player.entity';

const SCORES_CACHE_TTL_MS = 30 * 60 * 1000;
const RANKING_PAGE_SIZE = 50;
const TOP_SCORES_LIMIT = 100;
// Parallel osu! API requests when building the top plays.
const TOP_SCORES_CONCURRENCY = 5;

@Injectable()
export class PlayersService {
  private readonly logger = new Logger(PlayersService.name);
  private readonly scoresCache = new Map<
    number,
    { scores: PlayerScoresDto; expiresAt: number }
  >();
  private topScoresCache?: { scores: TopScoreDto[]; expiresAt: number };
  // Shared by concurrent requests while the top plays are being built.
  private topScoresBuild?: Promise<TopScoreDto[]>;

  constructor(
    @InjectRepository(Player)
    private readonly playersRepository: Repository<Player>,
    private readonly osuApi: OsuApiService,
    private readonly legacyService: LegacyService,
  ) {}

  async getPlayers(): Promise<PlayerDto[]> {
    const players = await this.playersRepository.find({
      order: { pp: 'DESC' },
    });
    return players.map((player) => this.toDto(player));
  }

  async getPlayer(id: number): Promise<PlayerDto> {
    return this.toDto(await this.findPlayer(id));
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

  // Pinned and top pp plays set during the vote year.
  async getScores(id: number): Promise<PlayerScoresDto> {
    await this.findPlayer(id);
    const cached = this.scoresCache.get(id);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.scores;
    }

    const [pinned, best] = await Promise.all([
      this.osuApi.getUserScores(id, 'pinned'),
      this.osuApi.getUserScores(id, 'best'),
    ]);
    const scores = {
      pinned: pinned.filter(isFromVoteYear).map(toScoreDto),
      best: best.filter(isFromVoteYear).map(toScoreDto),
    };
    this.scoresCache.set(id, {
      scores,
      expiresAt: Date.now() + SCORES_CACHE_TTL_MS,
    });
    return scores;
  }

  // Best pp plays of the vote year across all players.
  async getTopScores(): Promise<TopScoreDto[]> {
    if (this.topScoresCache && Date.now() < this.topScoresCache.expiresAt) {
      return this.topScoresCache.scores;
    }
    this.topScoresBuild ??= this.buildTopScores().finally(() => {
      this.topScoresBuild = undefined;
    });
    return this.topScoresBuild;
  }

  // Adds a player by osu! id or username, or refreshes it if already there.
  async addPlayer(user: string): Promise<PlayerDto> {
    const osuUser = await this.osuApi.getUser(
      /^\d+$/.test(user) ? Number(user) : `@${user}`,
    );
    const player = await this.playersRepository.save(
      this.fromOsuUser(
        osuUser,
        await this.playersRepository.findOneBy({ id: osuUser.id }),
      ),
    );
    return this.toDto(player);
  }

  // Imports the top `count` players of the FR pp ranking. Players that are
  // already in the list keep their admin settings.
  async importFromRanking(count: number): Promise<PlayerDto[]> {
    const imported: PlayerDto[] = [];
    const pages = Math.ceil(count / RANKING_PAGE_SIZE);
    for (let page = 1; page <= pages; page++) {
      const ranking = await this.osuApi.getCountryRanking('FR', page);
      for (const entry of ranking.slice(0, count - imported.length)) {
        imported.push(await this.addPlayer(String(entry.user.id)));
      }
      if (ranking.length < RANKING_PAGE_SIZE) {
        break;
      }
    }
    return imported;
  }

  // Re-fetches every player's stats from the osu! API.
  async refreshAll(): Promise<PlayerDto[]> {
    const players = await this.playersRepository.find();
    for (const player of players) {
      await this.refresh(player);
    }
    this.scoresCache.clear();
    this.topScoresCache = undefined;
    return this.getPlayers();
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
    return this.toDto(await this.playersRepository.save(player));
  }

  async deletePlayer(id: number): Promise<void> {
    const result = await this.playersRepository.delete(id);
    if (!result.affected) {
      throw new NotFoundException(`Player with ID: ${id} not found`);
    }
  }

  private async buildTopScores(): Promise<TopScoreDto[]> {
    const queue = await this.playersRepository.find();
    const scores: TopScoreDto[] = [];
    const worker = async () => {
      for (let player = queue.pop(); player; player = queue.pop()) {
        try {
          const { best } = await this.getScores(player.id);
          const summary = {
            id: player.id,
            username: player.username,
            avatarUrl: player.avatarUrl,
            countryCode: player.countryCode,
          };
          scores.push(...best.map((score) => ({ ...score, player: summary })));
        } catch (error) {
          // One failing player shouldn't hide everyone else's plays.
          this.logger.warn(
            `Could not fetch scores of ${player.username}: ${String(error)}`,
          );
        }
      }
    };
    await Promise.all(
      Array.from({ length: TOP_SCORES_CONCURRENCY }, () => worker()),
    );

    const top = scores
      .sort((a, b) => (b.pp ?? 0) - (a.pp ?? 0))
      .slice(0, TOP_SCORES_LIMIT);
    this.topScoresCache = {
      scores: top,
      expiresAt: Date.now() + SCORES_CACHE_TTL_MS,
    };
    return top;
  }

  private async refresh(player: Player): Promise<void> {
    try {
      const osuUser = await this.osuApi.getUser(player.id);
      await this.playersRepository.save(this.fromOsuUser(osuUser, player));
    } catch (error) {
      if (!(error instanceof NotFoundException)) {
        throw error;
      }
      // Restricted users disappear from the API.
      player.isRestricted = true;
      await this.playersRepository.save(player);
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
      globalRank: osuUser.statistics.global_rank,
      countryRank: osuUser.statistics.country_rank,
      pp: osuUser.statistics.pp,
      yearPlayCount: (osuUser.monthly_playcounts ?? [])
        .filter((month) => month.start_date.startsWith(`${VOTE_YEAR}-`))
        .reduce((sum, month) => sum + month.count, 0),
      isRestricted: osuUser.is_restricted ?? false,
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

  private toDto(player: Player): PlayerDto {
    const reasons = this.ineligibilityReasons(player);
    const snapshot = this.legacyService.getSnapshot(player.id);
    return {
      ...player,
      votable: reasons.length === 0,
      ineligibilityReasons: reasons,
      previous: snapshot && {
        globalRank: snapshot.globalRank,
        countryRank: snapshot.countryRank,
        pp: snapshot.pp,
        playCount: snapshot.playCount,
      },
      previousTopRank: previousTopRank(player.id),
    };
  }
}

function meetsPlayCountRule(player: Player): boolean {
  return player.yearPlayCount >= MIN_CANDIDATE_YEAR_PLAYCOUNT;
}

function isFromVoteYear(score: OsuScore): boolean {
  return score.ended_at.startsWith(`${VOTE_YEAR}-`);
}

function toScoreDto(score: OsuScore): ScoreDto {
  return {
    id: score.id,
    endedAt: score.ended_at,
    pp: score.pp,
    accuracy: score.accuracy,
    maxCombo: score.max_combo,
    rank: score.rank,
    mods: score.mods.map((mod) => mod.acronym),
    beatmap: {
      id: score.beatmap.id,
      title: score.beatmapset.title,
      artist: score.beatmapset.artist,
      version: score.beatmap.version,
      creator: score.beatmapset.creator,
      starRating: score.beatmap.difficulty_rating,
      coverUrl:
        score.beatmapset.covers['list@2x'] ??
        score.beatmapset.covers.list ??
        null,
    },
  };
}
