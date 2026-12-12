import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { VOTE_YEAR } from '../common/vote-rules';
import {
  OsuApiService,
  OsuMod,
  OsuRateLimitedError,
  OsuScore,
} from '../osu-api/osu-api.service';
import {
  PageDto,
  PlayerScoresDto,
  ScoreDto,
  TopScoreDto,
} from './dto/player.dto';
import { PlayerScores } from './player-scores.entity';
import { Player } from './player.entity';
import { StarRating } from './star-rating.entity';
import { SyncStateService } from './sync-state.service';

const TOP_SCORES_LIMIT = 200;
// Mods that change a map's star rating (HD does since the 2025 rework;
// CL, NF, SD, PF... do not).
const STAR_RATING_MODS = new Set([
  'HD',
  'DT',
  'NC',
  'HT',
  'DC',
  'HR',
  'EZ',
  'FL',
  'DA',
  'WU',
  'WD',
]);

// osu! updates last_visit with some delay.
const LAST_VISIT_MARGIN_MS = 10 * 60 * 1000;

// The players' pinned and top pp plays of the vote year, fetched from osu!
// and stored, with the star rating of their mods.
@Injectable()
export class ScoresService {
  private readonly logger = new Logger(ScoresService.name);
  // Per-player plays fetches in progress, shared by concurrent callers.
  private readonly scoreSyncs = new Map<number, Promise<PlayerScoresDto>>();
  // Best plays of all players, built from the stored rows; dropped
  // whenever plays change.
  private topScores?: TopScoreDto[];
  // Star rating fetches per beatmap and mods, shared by every player
  // who set a play on that map with those mods.
  private readonly starRatings = new Map<string, Promise<number | null>>();

  constructor(
    @InjectRepository(PlayerScores)
    private readonly scoresRepository: Repository<PlayerScores>,
    @InjectRepository(StarRating)
    private readonly starRatingsRepository: Repository<StarRating>,
    @InjectRepository(Player)
    private readonly playersRepository: Repository<Player>,
    private readonly syncState: SyncStateService,
    private readonly osuApi: OsuApiService,
  ) {}

  // Best pp plays of the vote year across all players, from the database.
  async getTopScoresPage(
    offset: number,
    limit: number,
  ): Promise<PageDto<TopScoreDto>> {
    const scores = await this.getTopScores();
    return {
      items: scores.slice(offset, offset + limit),
      total: scores.length,
    };
  }

  async getTopScores(): Promise<TopScoreDto[]> {
    if (this.topScores) {
      return this.topScores;
    }
    const [players, rows] = await Promise.all([
      this.playersRepository.find(),
      this.scoresRepository.find(),
    ]);
    const byId = new Map(players.map((player) => [player.id, player]));
    const scores: TopScoreDto[] = [];
    for (const row of rows) {
      const player = byId.get(row.playerId);
      if (!player) {
        continue;
      }
      const summary = {
        id: player.id,
        username: player.username,
        avatarUrl: player.avatarUrl,
        countryCode: player.countryCode,
      };
      scores.push(...row.best.map((score) => ({ ...score, player: summary })));
    }
    this.topScores = scores
      .sort((a, b) => (b.pp ?? 0) - (a.pp ?? 0))
      .slice(0, TOP_SCORES_LIMIT);
    return this.topScores;
  }

  // Pinned and top pp plays set during the vote year, as of the last sync.
  // A player never synced yet (just added) is fetched once, here.
  async getScores(id: number): Promise<PlayerScoresDto> {
    if (!(await this.playersRepository.existsBy({ id }))) {
      throw new NotFoundException(`Player with ID: ${id} not found`);
    }
    const row = await this.scoresRepository.findOneBy({ playerId: id });
    if (row) {
      return { pinned: row.pinned, best: row.best };
    }
    if (this.syncState.isFrozen()) {
      return { pinned: [], best: [] };
    }
    return this.syncScores(id);
  }

  async hasScores(playerId: number): Promise<boolean> {
    return this.scoresRepository.existsBy({ playerId });
  }

  async syncedPlayerIds(): Promise<Set<number>> {
    const rows = await this.scoresRepository.find({
      select: { playerId: true },
    });
    return new Set(rows.map((row) => row.playerId));
  }

  async deleteScores(playerId: number): Promise<void> {
    await this.scoresRepository.delete({ playerId });
    this.topScores = undefined;
  }

  // `full` fetches the plays even if they cannot have changed.
  syncScores(id: number, full = false): Promise<PlayerScoresDto> {
    let sync = this.scoreSyncs.get(id);
    if (!sync) {
      sync = this.fetchScores(id, full).finally(() =>
        this.scoreSyncs.delete(id),
      );
      this.scoreSyncs.set(id, sync);
    }
    return sync;
  }

  // Plays are stored right away, with the star ratings already known. The
  // others start as the map's nomod rating and are fixed in the background,
  // once every queued plays request has gone out.
  private async fetchScores(
    id: number,
    full: boolean,
  ): Promise<PlayerScoresDto> {
    const [player, row] = await Promise.all([
      this.playersRepository.findOneBy({ id }),
      this.scoresRepository.findOneBy({ playerId: id }),
    ]);
    const { keepPinned, keepBest } =
      !full && player && row
        ? await this.unchangedPlays(player, row)
        : { keepPinned: false, keepBest: false };
    if (row && keepPinned && keepBest) {
      return { pinned: row.pinned, best: row.best };
    }
    const syncedAt = new Date();
    const [pinned, best] = (
      await Promise.all([
        keepPinned ? [] : this.osuApi.getUserScores(id, 'pinned'),
        keepBest ? [] : this.osuApi.getUserScores(id, 'best'),
      ])
    ).map((plays) => plays.filter(isFromVoteYear));
    const known = await this.knownStarRatings(
      [...pinned, ...best].map(scoreStarRatingKey),
    );
    const toDtos = (plays: OsuScore[]) =>
      plays.map((score) =>
        toScoreDto(
          score,
          known.get(scoreStarRatingKey(score) ?? '') ??
            score.beatmap.difficulty_rating,
        ),
      );
    const scores = {
      pinned: row && keepPinned ? row.pinned : toDtos(pinned),
      best: row && keepBest ? row.best : toDtos(best),
    };
    await this.scoresRepository.save({
      playerId: id,
      ...scores,
      syncedAt: row && keepPinned ? row.syncedAt : syncedAt,
      // A restricted player has no plays in the API: fetch them all again
      // once unrestricted.
      playCount: player && !player.isRestricted ? player.playCount : null,
    });
    this.topScores = undefined;
    const missing = [...pinned, ...best].filter((score) => {
      const key = scoreStarRatingKey(score);
      return key !== null && !known.has(key);
    });
    if (missing.length > 0) {
      void this.completeStarRatings(id, missing);
    }
    return scores;
  }

  // Which stored plays cannot have changed since they were fetched: no new
  // best play without playing, no new pin without coming online.
  private async unchangedPlays(
    player: Player,
    row: PlayerScores,
  ): Promise<{ keepPinned: boolean; keepBest: boolean }> {
    if (player.isRestricted || row.playCount === null) {
      return { keepPinned: false, keepBest: false };
    }
    // A star rating that could not be fetched is only retried with its play.
    const isRated = async (plays: ScoreDto[]) => {
      const keys = plays
        .map((play) => starRatingKey(play.beatmap.id, play.mods))
        .filter((key) => key !== null);
      const known = await this.knownStarRatings(keys);
      return keys.every((key) => known.has(key));
    };
    const offlineSince =
      player.lastVisit && player.lastVisit.getTime() + LAST_VISIT_MARGIN_MS;
    return {
      keepPinned:
        offlineSince !== null &&
        offlineSince < row.syncedAt.getTime() &&
        (await isRated(row.pinned)),
      keepBest: player.playCount === row.playCount && (await isRated(row.best)),
    };
  }

  // Stored star ratings by key (null: the mods don't change it).
  private async knownStarRatings(
    starRatingKeys: (string | null)[],
  ): Promise<Map<string, number>> {
    const keys = [
      ...new Set(starRatingKeys.filter((key): key is string => key !== null)),
    ];
    if (keys.length === 0) {
      return new Map();
    }
    const rows = await this.starRatingsRepository.findBy({ key: In(keys) });
    return new Map(rows.map((row) => [row.key, row.starRating]));
  }

  // Fetches the missing star ratings of a player's plays, then updates the
  // stored plays with them.
  private async completeStarRatings(
    playerId: number,
    scores: OsuScore[],
  ): Promise<void> {
    const ratings = new Map<string, number>();
    await Promise.all(
      scores.map(async (score) => {
        const key = scoreStarRatingKey(score)!;
        const rating = await this.fetchStarRating(
          key,
          score.beatmap.id,
          starRatingMods(score.mods),
        );
        if (rating !== null) {
          ratings.set(key, rating);
        }
      }),
    );
    if (ratings.size === 0) {
      return;
    }
    // Read again: the plays may have changed since (or the player be gone).
    const row = await this.scoresRepository.findOneBy({ playerId });
    if (!row) {
      return;
    }
    const patch = (plays: ScoreDto[]) =>
      plays.map((play) => {
        const rating = ratings.get(
          starRatingKey(play.beatmap.id, play.mods) ?? '',
        );
        return rating === undefined
          ? play
          : { ...play, beatmap: { ...play.beatmap, starRating: rating } };
      });
    await this.scoresRepository.save({
      ...row,
      pinned: patch(row.pinned),
      best: patch(row.best),
    });
    this.topScores = undefined;
  }

  // Once per map and mods, then stored.
  private fetchStarRating(
    key: string,
    beatmapId: number,
    mods: OsuMod[],
  ): Promise<number | null> {
    let rating = this.starRatings.get(key);
    if (!rating) {
      rating = this.requestStarRating(key, beatmapId, mods);
      this.starRatings.set(key, rating);
    }
    return rating;
  }

  private async requestStarRating(
    key: string,
    beatmapId: number,
    mods: OsuMod[],
  ): Promise<number | null> {
    try {
      const attributes = await this.osuApi.getBeatmapAttributes(
        beatmapId,
        mods,
      );
      const starRating = attributes?.star_rating ?? null;
      if (starRating !== null) {
        await this.starRatingsRepository.save({ key, starRating });
      }
      return starRating;
    } catch (error) {
      // A long rate limit fails every queued request: the next sync retries
      // them, no need to log each one.
      if (!(error instanceof OsuRateLimitedError)) {
        this.logger.warn(
          `Could not fetch the star rating of map ${beatmapId}: ${String(error)}`,
        );
      }
      // Not cached as a failure: drop it so a later sync retries.
      this.starRatings.delete(key);
      return null;
    }
  }
}

// The mods of a play that change the map's star rating, in a stable order.
function starRatingMods(mods: OsuMod[]): OsuMod[] {
  return mods
    .filter((mod) => STAR_RATING_MODS.has(mod.acronym))
    .sort((a, b) => a.acronym.localeCompare(b.acronym));
}

// Key of the star_ratings table, or null when the mods don't change the
// star rating (the map's own rating then applies).
function starRatingKey(beatmapId: number, acronyms: string[]): string | null {
  const mods = acronyms.filter((mod) => STAR_RATING_MODS.has(mod)).sort();
  return mods.length === 0 ? null : `${beatmapId}:[${mods.join(',')}]`;
}

function scoreStarRatingKey(score: OsuScore): string | null {
  return starRatingKey(
    score.beatmap.id,
    score.mods.map((mod) => mod.acronym),
  );
}

function isFromVoteYear(score: OsuScore): boolean {
  return score.ended_at.startsWith(`${VOTE_YEAR}-`);
}

function toScoreDto(score: OsuScore, starRating: number): ScoreDto {
  const stats = score.statistics ?? {};
  return {
    id: score.id,
    endedAt: score.ended_at,
    pp: score.pp,
    accuracy: score.accuracy,
    maxCombo: score.max_combo,
    mapMaxCombo: mapMaxCombo(score),
    rank: score.rank,
    mods: score.mods.map((mod) => mod.acronym),
    count300: stats.great ?? 0,
    count100: stats.ok ?? 0,
    count50: stats.meh ?? 0,
    countMiss: stats.miss ?? 0,
    beatmap: {
      id: score.beatmap.id,
      title: score.beatmapset.title,
      artist: score.beatmapset.artist,
      version: score.beatmap.version,
      creator: score.beatmapset.creator,
      starRating,
      coverUrl:
        score.beatmapset.covers['list@2x'] ??
        score.beatmapset.covers.list ??
        null,
      backgroundUrl:
        score.beatmapset.covers['cover@2x'] ??
        score.beatmapset.covers.cover ??
        null,
    },
  };
}

// Every judgement that adds to the combo, at its best: the map's max combo.
// Classic scores carry the slider ticks as legacy_combo_increase.
function mapMaxCombo(score: OsuScore): number | null {
  const max = score.maximum_statistics;
  if (!max || max.great === undefined) {
    return null;
  }
  return (
    (max.great ?? 0) +
    (max.large_tick_hit ?? 0) +
    (max.slider_tail_hit ?? 0) +
    (max.legacy_combo_increase ?? 0)
  );
}
