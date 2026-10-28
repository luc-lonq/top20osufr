export const VOTE_YEAR = 2026;

// Points per tier and how many players can be placed in each tier.
// Every tier needs at least one player, so a ballot has 9 to 20 players.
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

export const MIN_VOTER_PLAYCOUNT = 20_000;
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
