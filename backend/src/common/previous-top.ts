// osu! ids of the top 20 of the 2025 vote, in order (index 0 is 1st).
export const PREVIOUS_TOP_YEAR = 2025;

// prettier-ignore
export const PREVIOUS_TOP_20 = [
  10325072, 7068158, 17104779, 25626082, 4301976,
  284905, 251683, 11159039, 7806847, 7810180,
  3257847, 13266755, 9246648, 14165027, 5783315,
  12529846, 7728757, 17067266, 12484908, 14176480,
];

// 1-based place in the 2025 top 20, or null.
export function previousTopRank(osuId: number): number | null {
  const index = PREVIOUS_TOP_20.indexOf(osuId);
  return index === -1 ? null : index + 1;
}
