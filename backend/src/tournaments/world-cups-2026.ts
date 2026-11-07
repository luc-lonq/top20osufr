export interface WorldCup {
  slug: string;
  name: string;
  // osu! ids of the French team's players.
  team: number[];
}

// The French national teams of 2026's world cups.
// prettier-ignore
export const WORLD_CUPS_2026: WorldCup[] = [
  {
    slug: 'owc-2026',
    name: 'osu! World Cup 2026',
    // Musty, Hifkil, Satsukiiii, MyzeJD, -bouingue, Thundur, fiaee, JapWhite
    team: [251683, 4301976, 25626082, 3257847, 17104779, 4141918, 10325072, 7068158],
  },
  {
    slug: '3wc-2026',
    name: '3 Digit World Cup 2026',
    // Musty, Hifkil, Satsukiiii, Thundur, JapWhite, viet soin tech
    team: [251683, 4301976, 25626082, 4141918, 7068158, 14165027],
  },
  {
    slug: '4wc-2026',
    name: '4 Digit World Cup 2026',
    // MyzeJD, Adrean, Lex_Al, Musty, fiaee (Oly9919 then), RedMunch, Traz,
    // viet soin tech
    team: [3257847, 21967, 12379868, 251683, 10325072, 23235560, 12484908, 14165027],
  },
];

// The world cups a player represented France in.
export function playerWorldCups(
  osuId: number,
): Pick<WorldCup, 'slug' | 'name'>[] {
  return WORLD_CUPS_2026.filter((cup) => cup.team.includes(osuId)).map(
    ({ slug, name }) => ({ slug, name }),
  );
}
