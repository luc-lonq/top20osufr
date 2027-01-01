import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { OsuApiService } from '../osu-api/osu-api.service';
import { Player } from '../players/player.entity';
import { TournamentPlayer } from './tournament-player.entity';
import { TournamentsService } from './tournaments.service';

describe('TournamentsService', () => {
  let service: TournamentsService;
  let profiles: TournamentPlayer[];
  const osuApi = { getUsers: jest.fn() };

  beforeEach(async () => {
    profiles = [];
    osuApi.getUsers.mockReset().mockImplementation((ids: number[]) =>
      Promise.resolve(
        ids.map((id) => ({
          id,
          username: `user${id}`,
          avatar_url: `avatar${id}`,
          country_code: 'FR',
        })),
      ),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TournamentsService,
        {
          provide: getRepositoryToken(TournamentPlayer),
          useValue: {
            find: () => Promise.resolve(profiles),
            save: (rows: TournamentPlayer[]) => {
              profiles.push(...rows);
              return Promise.resolve(rows);
            },
          },
        },
        {
          provide: getRepositoryToken(Player),
          useValue: {
            // Hifkil is a candidate, under his current name.
            find: () =>
              Promise.resolve([
                {
                  id: 4301976,
                  username: 'Hifkil',
                  avatarUrl: 'hifkil.png',
                  countryCode: 'FR',
                },
              ]),
          },
        },
        { provide: OsuApiService, useValue: osuApi },
      ],
    }).compile();
    service = module.get(TournamentsService);
  });

  it('fetches the participants 50 at a time', async () => {
    const ids = service.participantIds();
    await service.syncProfiles();
    expect(osuApi.getUsers).toHaveBeenCalledTimes(Math.ceil(ids.length / 50));
    expect(profiles).toHaveLength(ids.length);
  });

  it('fetches only the participants never fetched when asked', async () => {
    const ids = service.participantIds();
    await service.syncProfiles();
    profiles = profiles.filter((profile) => profile.id !== ids[0]);
    osuApi.getUsers.mockClear();
    await service.syncProfiles(true);
    expect(osuApi.getUsers).toHaveBeenCalledTimes(1);
    expect(osuApi.getUsers).toHaveBeenCalledWith([ids[0]]);
    osuApi.getUsers.mockClear();
    await service.syncProfiles(true);
    expect(osuApi.getUsers).not.toHaveBeenCalled();
  });

  it('lists the French teams with their players', async () => {
    await service.syncProfiles();
    const cups = await service.getWorldCups();
    expect(cups.map((cup) => [cup.slug, cup.team.length])).toEqual([
      ['owc-2026', 8],
      ['3wc-2026', 6],
      ['4wc-2026', 8],
      ['ezwc-2026', 6],
    ]);
    expect(cups[0].team[1]).toMatchObject({
      osuId: 4301976,
      username: 'Hifkil',
      isCandidate: true,
    });
  });

  it('names candidates from the player list and others from their profile', async () => {
    await service.syncProfiles();
    const oft = (await service.getTournaments()).find(
      (tournament) => tournament.slug === 'oft-2026',
    );
    expect(oft?.hasQualifiers).toBe(true);
    expect(oft?.results[0]).toMatchObject({
      osuId: 4301976,
      username: 'Hifkil',
      isCandidate: true,
      placement: [1, 1],
    });
    expect(oft?.results[1]).toMatchObject({
      username: `user${oft?.results[1].osuId}`,
      isCandidate: false,
    });
  });
});
