export interface WorldCup {
  slug: string;
  name: string;
  // osu! ids of the French team's players.
  team: number[];
  // France's final place [from, to], shared when it was a range.
  placement: [number, number];
}

// The French national teams of 2026's world cups.
// prettier-ignore
export const WORLD_CUPS_2026: WorldCup[] = [
  {
    slug: 'owc-2026',
    name: 'osu! World Cup 2026',
    // Musty, Hifkil, Satsukiiii, MyzeJD, -bouingue, Thundur, fiaee, JapWhite
    team: [251683, 4301976, 25626082, 3257847, 17104779, 4141918, 10325072, 7068158],
    placement: [13, 16],
  },
  {
    slug: '3wc-2026',
    name: '3 Digit World Cup 2026',
    // Musty, Hifkil, Satsukiiii, Thundur, JapWhite, viet soin tech
    team: [251683, 4301976, 25626082, 4141918, 7068158, 14165027],
    placement: [7, 8],
  },
  {
    slug: '4wc-2026',
    name: '4 Digit World Cup 2026',
    // MyzeJD, Adrean, Lex_Al, Musty, fiaee (Oly9919 then), RedMunch, Traz,
    // viet soin tech
    team: [3257847, 21967, 12379868, 251683, 10325072, 23235560, 12484908, 14165027],
    placement: [9, 12],
  },
  {
    slug: 'ezwc-2026',
    name: 'Easy World Cup 2026',
    // France A only: retraite, Punkysteria, Oly9919, MyzeJD, Arpi, - Sushi -
    team: [9652467, 10451063, 10325072, 3257847, 8664713, 15830382],
    placement: [7, 8],
  },
];

// The world cups a player represented France in.
export function playerWorldCups(
  osuId: number,
): Pick<WorldCup, 'slug' | 'name' | 'placement'>[] {
  return WORLD_CUPS_2026.filter((cup) => cup.team.includes(osuId)).map(
    ({ slug, name, placement }) => ({ slug, name, placement }),
  );
}
