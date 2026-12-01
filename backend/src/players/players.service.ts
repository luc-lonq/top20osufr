import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, ILike, In, Repository } from 'typeorm';
import { PREVIOUS_TOP_20, previousTopRank } from '../common/previous-top';
import {
  DATA_FREEZE_AT,
  isInCandidateRank,
  MAX_CANDIDATE_GLOBAL_RANK,
  MIN_CANDIDATE_YEAR_PLAYCOUNT,
  VOTE_YEAR,
} from '../common/vote-rules';
import { LegacyService } from '../legacy/legacy.service';
import { playerTournaments } from '../tournaments/player-tournaments';
import { TournamentsService } from '../tournaments/tournaments.service';
import { playerWorldCups } from '../tournaments/world-cups-2026';
import {
  OsuApiService,
  OsuMod,
  OsuRateLimitedError,
  OsuScore,
  OsuUser,
} from '../osu-api/osu-api.service';
import {
  AdminBadgeDto,
  PageDto,
  PlayerDto,
  PlayerScoresDto,
  PreviousTopEntryDto,
  ScoreDto,
  SyncStatusDto,
  TopScoreDto,
  UpdatePlayerDto,
} from './dto/player.dto';
import { HiddenBadge } from './hidden-badge.entity';
import { PlayerScores } from './player-scores.entity';
import { Player } from './player.entity';
import { SnapshotService } from './snapshot.service';
import { StarRating } from './star-rating.entity';
import { SyncState } from './sync-state.entity';

const RANKING_PAGE_SIZE = 50;

const TOP_SCORES_LIMIT = 200;
// How often every player's stats and plays are re-fetched from osu!.
const SYNC_INTERVAL_MS = 6 * 60 * 60 * 1000;
// How often the scheduler checks whether a sync or the freeze is due.
const SCHEDULER_TICK_MS = 60 * 1000;
const SYNC_STATE_ID = 'main';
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

@Injectable()
export class PlayersService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(PlayersService.name);
  private syncTimer?: NodeJS.Timeout;
  // The full sync in progress, if any.
  private syncing?: Promise<void>;
  // The freeze settings, kept from the last read of the sync state so
  // isFrozen() needs no query.
  private freezeAt: Date | null = DATA_FREEZE_AT;
  private frozenAt: Date | null = null;
  // Whether this start already looked for missing tournament profiles.
  private profilesChecked = false;
  // Per-player plays fetches in progress, shared by concurrent callers.
  private readonly scoreSyncs = new Map<number, Promise<PlayerScoresDto>>();
  // Best plays of all players, built from the stored rows; dropped
  // whenever plays change.
  private topScores?: TopScoreDto[];
  // Star rating fetches per beatmap and mods, shared by every player
  // who set a play on that map with those mods.
  private readonly starRatings = new Map<string, Promise<number | null>>();

  constructor(
    @InjectRepository(Player)
    private readonly playersRepository: Repository<Player>,
    @InjectRepository(PlayerScores)
    private readonly scoresRepository: Repository<PlayerScores>,
    @InjectRepository(StarRating)
    private readonly starRatingsRepository: Repository<StarRating>,
    @InjectRepository(SyncState)
    private readonly syncStateRepository: Repository<SyncState>,
    @InjectRepository(HiddenBadge)
    private readonly hiddenBadgesRepository: Repository<HiddenBadge>,
    private readonly snapshotService: SnapshotService,
    private readonly tournamentsService: TournamentsService,
    private readonly osuApi: OsuApiService,
    private readonly legacyService: LegacyService,
  ) {}

  async getPlayers(): Promise<PlayerDto[]> {
    const players = await this.playersRepository.find({
      order: { pp: 'DESC' },
    });
    const hidden = await this.hiddenBadges();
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
    const hidden = await this.hiddenBadges();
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
    return this.toDto(await this.findPlayer(id), await this.hiddenBadges());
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

  // Checks every minute whether a sync is due, or the freeze.
  onApplicationBootstrap(): void {
    this.syncTimer = setInterval(() => void this.tick(), SCHEDULER_TICK_MS);
    this.syncTimer.unref();
    void this.tick();
  }

  onModuleDestroy(): void {
    clearInterval(this.syncTimer);
  }

  // True once frozen, or from the freeze date on (the final sync may still
  // be running): the osu! data no longer changes.
  isFrozen(): boolean {
    return (
      this.frozenAt !== null ||
      (this.freezeAt !== null && Date.now() >= this.freezeAt.getTime())
    );
  }

  // When the current freeze started (its date, or when it was done), or
  // null when not frozen. The vote opens at it.
  frozenSince(): Date | null {
    return this.isFrozen() ? (this.freezeAt ?? this.frozenAt) : null;
  }

  async getSyncStatus(): Promise<SyncStatusDto> {
    const state = await this.loadSyncState();
    return {
      lastSyncAt: state.lastSyncAt,
      freezeAt: this.freezeAt,
      frozenAt: state.frozenAt,
      frozen: this.isFrozen(),
    };
  }

  // Admin: freezes now (the final sync runs in the background), unfreezes,
  // or moves the freeze date. A date in the future unfreezes too.
  async updateFreeze(update: {
    frozen?: boolean;
    freezeAt?: Date | null;
  }): Promise<SyncStatusDto> {
    const state = await this.loadSyncState();
    const now = new Date();
    if (update.freezeAt !== undefined) {
      state.freezeAt = update.freezeAt;
      state.freezeAtSet = true;
      if (update.freezeAt === null || update.freezeAt > now) {
        state.frozenAt = null;
      }
    }
    if (update.frozen === true && !this.isFrozenState(state, now)) {
      state.freezeAt = now;
      state.freezeAtSet = true;
    } else if (update.frozen === false) {
      state.frozenAt = null;
      // A past date would freeze again at the next tick.
      if (state.freezeAt && state.freezeAt <= now) {
        state.freezeAt = null;
      }
      state.freezeAtSet = true;
    }
    await this.syncStateRepository.save(state);
    this.remember(state);
    if (this.isFrozen() && !state.frozenAt) {
      // The final sync; if another sync runs, the next tick does it.
      this.freeze().catch((error: unknown) =>
        this.logger.error(`Freeze failed: ${String(error)}`),
      );
    }
    return this.getSyncStatus();
  }

  private isFrozenState(state: SyncState, now: Date): boolean {
    return (
      state.frozenAt !== null ||
      (state.freezeAt !== null && now >= state.freezeAt)
    );
  }

  private remember(state: SyncState): void {
    this.freezeAt = state.freezeAt;
    this.frozenAt = state.frozenAt;
  }

  async tick(): Promise<void> {
    if (this.syncing) {
      return;
    }
    try {
      const state = await this.loadSyncState();
      if (state.frozenAt) {
        return;
      }
      if (this.isFrozen()) {
        await this.freeze();
      } else if (this.isSyncDue(state)) {
        await this.syncAll();
      } else {
        // Players added since the last sync (an import, ...).
        await this.runExclusive(() => this.syncMissingScores());
        if (!this.profilesChecked) {
          // Once per start: a restricted participant never comes back from
          // the API, so this would otherwise run every minute.
          this.profilesChecked = true;
          if (await this.tournamentsService.hasMissingProfiles()) {
            await this.runExclusive(() =>
              this.tournamentsService.syncProfiles(),
            );
          }
        }
      }
    } catch (error) {
      this.logger.error(`Scheduled sync failed: ${String(error)}`);
    }
  }

  // Re-fetches every player's profile stats and plays together. One sync at
  // a time, and none once the data is frozen.
  syncAll(): Promise<void> {
    if (this.isFrozen()) {
      return Promise.resolve();
    }
    return this.runExclusive(async () => {
      await this.runSync();
    });
  }

  // The final sync at the freeze, then the snapshot for next year.
  freeze(): Promise<void> {
    return this.runExclusive(async () => {
      const state = await this.loadSyncState();
      if (state.frozenAt) {
        return;
      }
      this.logger.log('Freezing the osu! data for the vote: final sync');
      if (!(await this.runSync())) {
        // Rate limited: not frozen yet, the next tick runs the final sync
        // again (nothing else syncs meanwhile).
        this.logger.warn('Final sync incomplete, retrying at the next tick');
        return;
      }
      const frozenAt = new Date();
      this.frozenAt = frozenAt;
      const players = await this.playersRepository.find();
      const snapshotPath = this.snapshotService.exportPlayers(
        players,
        `${VOTE_YEAR + 1}-01-01`,
      );
      await this.syncStateRepository.save({
        ...state,
        frozenAt,
        snapshotPath,
      });
      this.logger.log(`Data frozen; snapshot written to ${snapshotPath}`);
    });
  }

  private runExclusive(task: () => Promise<void>): Promise<void> {
    this.syncing ??= task().finally(() => {
      this.syncing = undefined;
    });
    return this.syncing;
  }

  private async loadSyncState(): Promise<SyncState> {
    const state = (await this.syncStateRepository.findOneBy({
      id: SYNC_STATE_ID,
    })) ?? {
      id: SYNC_STATE_ID,
      lastSyncAt: null,
      freezeAt: null,
      freezeAtSet: false,
      frozenAt: null,
      snapshotPath: null,
    };
    if (!state.freezeAtSet) {
      state.freezeAt = DATA_FREEZE_AT;
    }
    this.remember(state);
    return state;
  }

  private assertNotFrozen(): void {
    if (this.isFrozen()) {
      throw new ConflictException(
        'Les données osu! sont figées depuis l’ouverture du vote.',
      );
    }
  }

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
    await this.findPlayer(id);
    const row = await this.scoresRepository.findOneBy({ playerId: id });
    if (row) {
      return { pinned: row.pinned, best: row.best };
    }
    if (this.isFrozen()) {
      return { pinned: [], best: [] };
    }
    return this.syncScores(id);
  }

  // Adds a player by osu! id or username, or refreshes it if already there.
  // A new player's plays are fetched in the background, unless
  // `fetchScores` is false: the scheduler then fetches them within a minute,
  // one player at a time.
  async addPlayer(user: string, fetchScores = true): Promise<PlayerDto> {
    this.assertNotFrozen();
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
    if (
      fetchScores &&
      !(await this.scoresRepository.existsBy({ playerId: player.id }))
    ) {
      this.syncScores(player.id).catch((error: unknown) =>
        this.logger.warn(
          `Could not fetch the plays of ${player.username}: ${String(error)}`,
        ),
      );
    }
    return this.toDto(player, await this.hiddenBadges());
  }

  // Imports the top `count` players of the FR pp ranking, leaving out those
  // outside the world top 10 000. Players that are already in the list
  // keep their admin settings.
  async importFromRanking(count: number): Promise<PlayerDto[]> {
    this.assertNotFrozen();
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

  // Admin: syncs everyone now instead of waiting for the next run.
  async refreshAll(): Promise<void> {
    this.assertNotFrozen();
    await this.syncAll();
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
      await this.hiddenBadges(),
    );
  }

  async deletePlayer(id: number): Promise<void> {
    const result = await this.playersRepository.delete(id);
    if (!result.affected) {
      throw new NotFoundException(`Player with ID: ${id} not found`);
    }
    await this.scoresRepository.delete({ playerId: id });
    this.topScores = undefined;
  }

  // Due when the last sync is older than the interval.
  private isSyncDue(state: SyncState): boolean {
    return (
      !state.lastSyncAt ||
      Date.now() - state.lastSyncAt.getTime() > SYNC_INTERVAL_MS
    );
  }

  // False when osu! rate limited it: not done, to run again.
  private async runSync(): Promise<boolean> {
    const players = await this.playersRepository.find();
    if (players.length === 0) {
      return true;
    }
    if (!(await this.syncPlayers(players, true))) {
      // Not stamped: the next tick tries again once osu! lets us.
      return false;
    }
    try {
      await this.tournamentsService.syncProfiles();
    } catch (error) {
      this.logger.warn(
        `Could not sync the tournament participants: ${String(error)}`,
      );
    }
    await this.syncStateRepository.save({
      ...(await this.loadSyncState()),
      lastSyncAt: new Date(),
    });
    return true;
  }

  // Fetches the plays of players that have none stored yet.
  private async syncMissingScores(): Promise<void> {
    const [players, synced] = await Promise.all([
      this.playersRepository.find(),
      this.scoresRepository.find({ select: { playerId: true } }),
    ]);
    const syncedIds = new Set(synced.map((row) => row.playerId));
    const missing = players.filter((player) => !syncedIds.has(player.id));
    if (missing.length > 0) {
      await this.syncPlayers(missing, false);
    }
  }

  // Syncs the plays of `players`, and their profiles when `refreshProfiles`.
  // Every request is queued at once and the API service sends them by
  // priority: all the profiles, then all the plays, then the star ratings.
  // Returns false if osu! rate limited us for long: the sync stops there.
  private async syncPlayers(
    players: Player[],
    refreshProfiles: boolean,
  ): Promise<boolean> {
    const started = Date.now();
    let failed = 0;
    let rateLimited: OsuRateLimitedError | undefined;
    // One failing player shouldn't stop the others.
    const forEach = async (
      targets: Player[],
      task: (player: Player) => Promise<unknown>,
    ): Promise<Player[]> => {
      const done = await Promise.all(
        targets.map(async (player) => {
          try {
            // A task returns false when the player is gone (removed).
            return (await task(player)) !== false;
          } catch (error) {
            if (error instanceof OsuRateLimitedError) {
              rateLimited = error;
            } else {
              failed++;
              this.logger.warn(
                `Could not sync ${player.username}: ${String(error)}`,
              );
            }
            return false;
          }
        }),
      );
      return targets.filter((_, index) => done[index]);
    };
    let toSync = players;
    if (refreshProfiles) {
      toSync = await forEach(players, (player) => this.refresh(player));
    }
    if (!rateLimited) {
      await forEach(toSync, (player) => this.syncScores(player.id));
    }
    if (rateLimited) {
      this.logger.warn(`Sync stopped: ${rateLimited.message}`);
      return false;
    }
    this.logger.log(
      `Synced ${players.length - failed}/${players.length} players in ${Math.round((Date.now() - started) / 1000)}s`,
    );
    return true;
  }

  // Fetches one player's plays and stores them.
  private syncScores(id: number): Promise<PlayerScoresDto> {
    let sync = this.scoreSyncs.get(id);
    if (!sync) {
      sync = this.fetchScores(id).finally(() => this.scoreSyncs.delete(id));
      this.scoreSyncs.set(id, sync);
    }
    return sync;
  }

  // Plays are stored right away, with the star ratings already known. The
  // others start as the map's nomod rating and are fixed in the background,
  // once every queued plays request has gone out.
  private async fetchScores(id: number): Promise<PlayerScoresDto> {
    const [pinned, best] = (
      await Promise.all([
        this.osuApi.getUserScores(id, 'pinned'),
        this.osuApi.getUserScores(id, 'best'),
      ])
    ).map((plays) => plays.filter(isFromVoteYear));
    const known = await this.knownStarRatings([...pinned, ...best]);
    const toDtos = (plays: OsuScore[]) =>
      plays.map((score) =>
        toScoreDto(
          score,
          known.get(scoreStarRatingKey(score) ?? '') ??
            score.beatmap.difficulty_rating,
        ),
      );
    const scores = { pinned: toDtos(pinned), best: toDtos(best) };
    await this.scoresRepository.save({
      playerId: id,
      ...scores,
      syncedAt: new Date(),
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

  // Stored star ratings of the plays' maps and mods, by key.
  private async knownStarRatings(
    scores: OsuScore[],
  ): Promise<Map<string, number>> {
    const keys = [
      ...new Set(
        scores
          .map(scoreStarRatingKey)
          .filter((key): key is string => key !== null),
      ),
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

  // Updates a player's profile. Returns false when the player dropped out
  // of the world top 10 000 and was removed.
  private async refresh(player: Player): Promise<boolean> {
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

  private async hiddenBadges(): Promise<Set<string>> {
    const rows = await this.hiddenBadgesRepository.find();
    return new Set(rows.map((row) => row.imageUrl));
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
