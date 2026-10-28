import type { Player } from '@/lib/api'

// pp gained since January 1st 2026, null without a snapshot.
export function ppGain(player: Player): number | null {
  const before = player.previous?.pp
  return before == null ? null : player.pp - before
}

// Ranks climbed since January 1st 2026 (positive = better rank).
export function rankGain(
  now: number | null,
  before: number | null | undefined,
): number | null {
  return now == null || before == null ? null : before - now
}
