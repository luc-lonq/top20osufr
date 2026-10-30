import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Injectable } from '@nestjs/common';
import { Player } from './player.entity';

// Writes the players' stats at the freeze to a SQLite file with the same
// `players` table as last year's export, so next year's app can read it
// through LEGACY_DB_PATH to show the evolution since that day.
@Injectable()
export class SnapshotService {
  // `day` names the file, e.g. 2027-01-01.
  exportPlayers(players: Player[], day: string): string {
    const dir = process.env.SNAPSHOT_DIR ?? 'snapshots';
    mkdirSync(dir, { recursive: true });
    const path = join(dir, `players-${day}.sqlite`);

    const db = new DatabaseSync(path);
    try {
      db.exec(`
        DROP TABLE IF EXISTS players;
        CREATE TABLE players (
          id INTEGER PRIMARY KEY,
          username TEXT NOT NULL,
          rank INTEGER,
          country_rank INTEGER,
          pp REAL,
          playcount INTEGER,
          country_code TEXT,
          eligible INTEGER
        );
      `);
      const insert = db.prepare(
        'INSERT INTO players VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      );
      for (const player of players) {
        insert.run(
          player.id,
          player.username,
          player.globalRank,
          player.countryRank,
          player.pp,
          player.playCount,
          player.countryCode,
          player.eligible ? 1 : 0,
        );
      }
    } finally {
      db.close();
    }
    return path;
  }
}
