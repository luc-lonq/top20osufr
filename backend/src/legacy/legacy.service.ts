import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { Injectable, Logger } from '@nestjs/common';

// A player's stats on January 1st 2026, used to show how they evolved
// over the year.
export interface LegacySnapshot {
  osuId: number;
  username: string;
  globalRank: number | null;
  countryRank: number | null;
  pp: number | null;
  playCount: number | null;
}

// The SQLite file is the export of last year's app: its `players` table
// holds the stats as of January 1st 2026.
const SNAPSHOT_QUERY = `
  SELECT
    id AS osuId,
    username,
    rank AS globalRank,
    country_rank AS countryRank,
    pp,
    playcount AS playCount
  FROM players
`;

@Injectable()
export class LegacyService {
  private readonly logger = new Logger(LegacyService.name);
  private snapshots: Map<number, LegacySnapshot> | null = null;

  getSnapshots(): LegacySnapshot[] {
    return [...this.load().values()];
  }

  getSnapshot(osuId: number): LegacySnapshot | null {
    return this.load().get(osuId) ?? null;
  }

  private load(): Map<number, LegacySnapshot> {
    if (this.snapshots) {
      return this.snapshots;
    }
    const path = process.env.LEGACY_DB_PATH ?? 'database.sqlite';
    if (!existsSync(path)) {
      this.logger.warn(`Legacy database not found at ${path}`);
      this.snapshots = new Map();
      return this.snapshots;
    }
    const db = new DatabaseSync(path, { readOnly: true });
    try {
      const rows = db
        .prepare(SNAPSHOT_QUERY)
        .all() as unknown as LegacySnapshot[];
      this.snapshots = new Map(rows.map((row) => [row.osuId, { ...row }]));
      return this.snapshots;
    } finally {
      db.close();
    }
  }
}
