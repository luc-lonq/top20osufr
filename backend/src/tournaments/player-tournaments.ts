import { TOURNAMENTS_2026 } from './tournaments-2026';

// One tournament a player took part in, with how they did.
export interface PlayerTournament {
  slug: string;
  name: string;
  startDate: string | null;
  endDate: string | null;
  url: string;
  format: string;
  participants: number;
  placement: [number, number] | null;
  seed: number | null;
}

const byPlayer = new Map<number, PlayerTournament[]>();
for (const tournament of TOURNAMENTS_2026) {
  for (const result of tournament.results) {
    const list = byPlayer.get(result.osuId) ?? [];
    list.push({
      slug: tournament.slug,
      name: tournament.name,
      startDate: tournament.startDate,
      endDate: tournament.endDate,
      url: tournament.url,
      format: tournament.format,
      participants: tournament.results.length,
      placement: result.placement,
      seed: result.seed,
    });
    byPlayer.set(result.osuId, list);
  }
}

// The vote year's tournaments of a player, most recent first.
export function playerTournaments(osuId: number): PlayerTournament[] {
  return [...(byPlayer.get(osuId) ?? [])].sort((a, b) =>
    (b.endDate ?? '').localeCompare(a.endDate ?? ''),
  );
}
