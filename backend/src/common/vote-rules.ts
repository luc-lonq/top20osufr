export const VOTE_YEAR = 2026;

// The vote opens on 1 January 2027, 00:00 in France (UTC+1). The osu! data
// gets a final sync at that moment, then stays frozen. The default only:
// the admins can move the date, or freeze right away.
export const DATA_FREEZE_AT = new Date('2027-01-01T00:00:00+01:00');

// Points per tier and how many players can be placed in each tier.
// Every place must be filled, so a ballot has exactly 20 players.
export const POINT_TIERS: { points: number; slots: number }[] = [
  { points: 10, slots: 1 },
  { points: 9, slots: 1 },
  { points: 8, slots: 2 },
  { points: 7, slots: 2 },
  { points: 6, slots: 2 },
  { points: 5, slots: 2 },
  { points: 4, slots: 3 },
  { points: 3, slots: 3 },
  { points: 2, slots: 4 },
];

// Places on a full ballot: only full ballots count.
export const BALLOT_SIZE = POINT_TIERS.reduce(
  (sum, tier) => sum + tier.slots,
  0,
);

export const MIN_VOTER_PLAYCOUNT = 20_000;
// Candidates must be in the world top 10 000: no one outside it can be
// added, and the syncs remove those who drop out of it.
export const MAX_CANDIDATE_GLOBAL_RANK = 10_000;

// No rank (inactive for months) is out of the top too.
export function isInCandidateRank(globalRank: number | null): boolean {
  return globalRank !== null && globalRank <= MAX_CANDIDATE_GLOBAL_RANK;
}
export const MIN_CANDIDATE_YEAR_PLAYCOUNT = 5_000;

// Countries with French as an official language (fr.wikipedia.org/wiki/
// Liste_des_pays_ayant_le_français_pour_langue_officielle), plus French
// overseas territories that osu! may report with their own country code.
// prettier-ignore
export const FRANCOPHONE_COUNTRIES = new Set([
  // Europe
  'FR', 'BE', 'CH', 'LU', 'MC',
  // Americas
  'CA', 'HT',
  // Africa
  'BJ', 'BF', 'BI', 'CM', 'CF', 'KM', 'CG', 'CD', 'CI', 'DJ', 'GA', 'GN',
  'GQ', 'MG', 'ML', 'NE', 'RW', 'SN', 'SC', 'TD', 'TG',
  // Oceania
  'VU',
  // French overseas territories
  'RE', 'GP', 'MQ', 'GF', 'YT', 'NC', 'PF', 'PM', 'WF', 'BL', 'MF',
]);
