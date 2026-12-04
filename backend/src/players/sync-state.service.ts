import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DATA_FREEZE_AT } from '../common/vote-rules';
import { SyncStatusDto } from './dto/player.dto';
import { SyncState } from './sync-state.entity';

const SYNC_STATE_ID = 'main';

type FreezeFields = Pick<SyncState, 'freezeAt' | 'frozenAt'>;

// Frozen once done, or from the freeze date on (the final sync may still
// be running): the osu! data no longer changes.
export function isFrozenState(state: FreezeFields, now = Date.now()): boolean {
  return (
    state.frozenAt !== null ||
    (state.freezeAt !== null && now >= state.freezeAt.getTime())
  );
}

// The single sync_state row: when the data was last synced, and the freeze
// for the vote. The freeze is kept from the last read, so isFrozen() needs
// no query.
@Injectable()
export class SyncStateService {
  private freeze: FreezeFields = { freezeAt: DATA_FREEZE_AT, frozenAt: null };

  constructor(
    @InjectRepository(SyncState)
    private readonly repository: Repository<SyncState>,
  ) {}

  async load(): Promise<SyncState> {
    const state = (await this.repository.findOneBy({ id: SYNC_STATE_ID })) ?? {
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

  async save(state: SyncState): Promise<void> {
    await this.repository.save(state);
    this.remember(state);
  }

  isFrozen(): boolean {
    return isFrozenState(this.freeze);
  }

  // When the current freeze started (its date, or when it was done), or
  // null when not frozen. The vote opens at it.
  frozenSince(): Date | null {
    return this.isFrozen()
      ? (this.freeze.freezeAt ?? this.freeze.frozenAt)
      : null;
  }

  assertNotFrozen(): void {
    if (this.isFrozen()) {
      throw new ConflictException(
        'Les données osu! sont figées depuis l’ouverture du vote.',
      );
    }
  }

  async getStatus(): Promise<SyncStatusDto> {
    const state = await this.load();
    return {
      lastSyncAt: state.lastSyncAt,
      freezeAt: state.freezeAt,
      frozenAt: state.frozenAt,
      frozen: this.isFrozen(),
    };
  }

  private remember(state: SyncState): void {
    this.freeze = { freezeAt: state.freezeAt, frozenAt: state.frozenAt };
  }
}
