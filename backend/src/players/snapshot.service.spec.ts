import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LegacyService } from '../legacy/legacy.service';
import { Player } from './player.entity';
import { SnapshotService } from './snapshot.service';

describe('SnapshotService', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'snapshot-'));
    process.env.SNAPSHOT_DIR = dir;
  });

  afterEach(() => {
    delete process.env.SNAPSHOT_DIR;
    delete process.env.LEGACY_DB_PATH;
    rmSync(dir, { recursive: true, force: true });
  });

  it("writes a file next year's LegacyService can read", () => {
    const player = {
      id: 11159039,
      username: 'Yseri',
      globalRank: 55,
      countryRank: 1,
      pp: 20149.5,
      playCount: 123456,
      countryCode: 'FR',
      eligible: true,
    } as Player;
    const path = new SnapshotService().exportPlayers([player], '2027-01-01');
    expect(path).toBe(join(dir, 'players-2027-01-01.sqlite'));

    process.env.LEGACY_DB_PATH = path;
    expect(new LegacyService().getSnapshot(11159039)).toEqual({
      osuId: 11159039,
      username: 'Yseri',
      globalRank: 55,
      countryRank: 1,
      pp: 20149.5,
      playCount: 123456,
    });
  });
});
