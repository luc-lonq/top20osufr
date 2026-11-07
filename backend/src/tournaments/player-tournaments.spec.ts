import { playerTournaments } from './player-tournaments';

describe('playerTournaments', () => {
  it("lists a player's tournaments, most recent first", () => {
    // Hifkil: OFT winner (seed 3), LAN Montpellier 2nd.
    const tournaments = playerTournaments(4301976);
    expect(tournaments.map((t) => [t.slug, t.placement, t.seed])).toEqual([
      ['oft-2026', [1, 1], 3],
      ['lan-montpellier-2026', [2, 2], null],
    ]);
    expect(tournaments[0].participants).toBe(99);
  });

  it('is empty for a player in no tournament', () => {
    expect(playerTournaments(1)).toEqual([]);
  });
});
