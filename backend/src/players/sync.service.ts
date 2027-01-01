import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { VOTE_YEAR } from '../common/vote-rules';
import { OsuRateLimitedError } from '../osu-api/osu-api.service';
import { TournamentsService } from '../tournaments/tournaments.service';
import { SyncStatusDto } from './dto/player.dto';
import { Player } from './player.entity';
import { PlayersService } from './players.service';
import { ScoresService } from './scores.service';
import { SnapshotService } from './snapshot.service';
import { SyncState } from './sync-state.entity';
import { isFrozenState, SyncStateService } from './sync-state.service';

// How often every player's stats and plays are re-fetched from osu!.
const SYNC_INTERVAL_MS = 6 * 60 * 60 * 1000;
// How often the scheduler checks whether a sync or the freeze is due.
const SCHEDULER_TICK_MS = 60 * 1000;

// Keeps the osu! data fresh until the freeze: a full sync every few hours,
// then one final sync and the snapshot for next year.
@Injectable()
export class SyncService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(SyncService.name);
  private syncTimer?: NodeJS.Timeout;
  // The sync task running (full, final, missing plays...): one at a time.
  private syncing?: Promise<void>;
  // Whether this start already looked for missing tournament profiles.
  private profilesChecked = false;

  constructor(
    @InjectRepository(Player)
    private readonly playersRepository: Repository<Player>,
    private readonly syncState: SyncStateService,
    private readonly players: PlayersService,
    private readonly scores: ScoresService,
    private readonly tournamentsService: TournamentsService,
    private readonly snapshotService: SnapshotService,
  ) {}

  // Checks every minute whether a sync is due, or the freeze.
  onApplicationBootstrap(): void {
    this.syncTimer = setInterval(() => void this.tick(), SCHEDULER_TICK_MS);
    this.syncTimer.unref();
    void this.tick();
  }

  onModuleDestroy(): void {
    clearInterval(this.syncTimer);
  }

  // Admin: freezes now (the final sync runs in the background), unfreezes,
  // or moves the freeze date. A date in the future unfreezes too.
  async updateFreeze(update: {
    frozen?: boolean;
    freezeAt?: Date | null;
  }): Promise<SyncStatusDto> {
    const state = await this.syncState.load();
    const now = new Date();
    if (update.freezeAt !== undefined) {
      state.freezeAt = update.freezeAt;
      state.freezeAtSet = true;
      if (update.freezeAt === null || update.freezeAt > now) {
        state.frozenAt = null;
      }
    }
    if (update.frozen === true && !isFrozenState(state, now.getTime())) {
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
    await this.syncState.save(state);
    if (this.syncState.isFrozen() && !state.frozenAt) {
      // The final sync; if another sync runs, the next tick does it.
      this.freeze().catch((error: unknown) =>
        this.logger.error(`Freeze failed: ${String(error)}`),
      );
    }
    return this.syncState.getStatus();
  }

  async tick(): Promise<void> {
    if (this.syncing) {
      return;
    }
    try {
      const state = await this.syncState.load();
      if (state.frozenAt) {
        // Participants added to the data after the freeze still need a name.
        await this.syncMissingProfilesOnce();
        return;
      }
      if (this.syncState.isFrozen()) {
        await this.freeze();
      } else if (isSyncDue(state)) {
        await this.syncAll();
      } else {
        // Players added since the last sync (an import, ...).
        await this.runExclusive(() => this.syncMissingScores());
        await this.syncMissingProfilesOnce();
      }
    } catch (error) {
      this.logger.error(`Scheduled sync failed: ${String(error)}`);
    }
  }

  // Once per start: a restricted participant never comes back from the API,
  // so this would otherwise run every minute.
  private async syncMissingProfilesOnce(): Promise<void> {
    if (this.profilesChecked) {
      return;
    }
    this.profilesChecked = true;
    await this.runExclusive(() => this.tournamentsService.syncProfiles(true));
  }

  // Admin: syncs everyone now instead of waiting for the next run.
  async refreshAll(): Promise<void> {
    this.syncState.assertNotFrozen();
    await this.syncAll();
  }

  // Re-fetches every player's profile stats and plays together. One sync at
  // a time, and none once the data is frozen.
  syncAll(): Promise<void> {
    if (this.syncState.isFrozen()) {
      return Promise.resolve();
    }
    return this.runExclusive(async () => {
      await this.runSync();
    });
  }

  // The final sync at the freeze, then the snapshot for next year.
  freeze(): Promise<void> {
    return this.runExclusive(async () => {
      if ((await this.syncState.load()).frozenAt) {
        return;
      }
      this.logger.log('Freezing the osu! data for the vote: final sync');
      if (!(await this.runSync(true))) {
        // Rate limited: not frozen yet, the next tick runs the final sync
        // again (nothing else syncs meanwhile).
        this.logger.warn('Final sync incomplete, retrying at the next tick');
        return;
      }
      const players = await this.playersRepository.find();
      const snapshotPath = this.snapshotService.exportPlayers(
        players,
        `${VOTE_YEAR + 1}-01-01`,
      );
      // Read again: the final sync stamped lastSyncAt.
      await this.syncState.save({
        ...(await this.syncState.load()),
        frozenAt: new Date(),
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

  // False when osu! rate limited it: not done, to run again. `full` fetches
  // the plays of every player, even those who cannot have new ones.
  private async runSync(full = false): Promise<boolean> {
    const players = await this.playersRepository.find();
    if (players.length === 0) {
      return true;
    }
    if (!(await this.syncPlayers(players, true, full))) {
      return false;
    }
    try {
      await this.tournamentsService.syncProfiles();
    } catch (error) {
      this.logger.warn(
        `Could not sync the tournament participants: ${String(error)}`,
      );
    }
    await this.syncState.save({
      ...(await this.syncState.load()),
      lastSyncAt: new Date(),
    });
    return true;
  }

  // Fetches the plays of players that have none stored yet.
  private async syncMissingScores(): Promise<void> {
    const [players, synced] = await Promise.all([
      this.playersRepository.find(),
      this.scores.syncedPlayerIds(),
    ]);
    const missing = players.filter((player) => !synced.has(player.id));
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
    full = false,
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
      toSync = await forEach(players, (player) => this.players.refresh(player));
    }
    if (!rateLimited) {
      await forEach(toSync, (player) =>
        this.scores.syncScores(player.id, full),
      );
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
}

function isSyncDue(state: SyncState): boolean {
  return (
    !state.lastSyncAt ||
    Date.now() - state.lastSyncAt.getTime() > SYNC_INTERVAL_MS
  );
}
