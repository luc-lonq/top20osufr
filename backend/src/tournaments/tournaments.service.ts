import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OsuApiService } from '../osu-api/osu-api.service';
import { Player } from '../players/player.entity';
import { TournamentPlayer } from './tournament-player.entity';
import { TOURNAMENTS_2026 } from './tournaments-2026';
import { WORLD_CUPS_2026 } from './world-cups-2026';

// The osu! API returns at most 50 users per request.
const USERS_PER_REQUEST = 50;

export interface TournamentStandingDto {
  osuId: number;
  username: string;
  avatarUrl: string;
  countryCode: string | null;
  // Final place [from, to]; null when out in the qualifiers.
  placement: [number, number] | null;
  seed: number | null;
  // In this year's candidate list (has a player page).
  isCandidate: boolean;
}

export interface WorldCupDto {
  slug: string;
  name: string;
  // France's final place [from, to].
  placement: [number, number];
  team: Omit<TournamentStandingDto, 'placement' | 'seed'>[];
}

export interface TournamentDto {
  slug: string;
  name: string;
  startDate: string | null;
  endDate: string | null;
  url: string;
  format: string;
  hasQualifiers: boolean;
  results: TournamentStandingDto[];
}

@Injectable()
export class TournamentsService {
  private readonly logger = new Logger(TournamentsService.name);

  constructor(
    @InjectRepository(TournamentPlayer)
    private readonly tournamentPlayersRepository: Repository<TournamentPlayer>,
    @InjectRepository(Player)
    private readonly playersRepository: Repository<Player>,
    private readonly osuApi: OsuApiService,
  ) {}

  // Every participant's osu! id (tournaments and national teams), once.
  participantIds(): number[] {
    return [
      ...new Set([
        ...TOURNAMENTS_2026.flatMap((tournament) =>
          tournament.results.map((result) => result.osuId),
        ),
        ...WORLD_CUPS_2026.flatMap((cup) => cup.team),
      ]),
    ];
  }

  // The French teams of the year's world cups.
  async getWorldCups(): Promise<WorldCupDto[]> {
    const profiles = await this.loadProfiles();
    return WORLD_CUPS_2026.map((cup) => ({
      slug: cup.slug,
      name: cup.name,
      placement: cup.placement,
      team: cup.team.map((osuId) => profiles(osuId)),
    }));
  }

  // The tournaments, most recent first, with each participant's profile.
  async getTournaments(): Promise<TournamentDto[]> {
    const profiles = await this.loadProfiles();
    return [...TOURNAMENTS_2026]
      .sort((a, b) => (b.endDate ?? '').localeCompare(a.endDate ?? ''))
      .map((tournament) => ({
        slug: tournament.slug,
        name: tournament.name,
        startDate: tournament.startDate,
        endDate: tournament.endDate,
        url: tournament.url,
        format: tournament.format,
        hasQualifiers: tournament.results.some((r) => r.seed !== null),
        results: tournament.results.map((result) => ({
          ...profiles(result.osuId),
          placement: result.placement,
          seed: result.seed,
        })),
      }));
  }

  // Name and avatar of an osu! id: the candidate's when they are one,
  // else the synced profile.
  private async loadProfiles() {
    const [players, profiles] = await Promise.all([
      this.playersRepository.find(),
      this.tournamentPlayersRepository.find(),
    ]);
    const candidates = new Map(players.map((player) => [player.id, player]));
    const others = new Map(profiles.map((profile) => [profile.id, profile]));
    return (osuId: number) => {
      const profile = candidates.get(osuId) ?? others.get(osuId);
      return {
        osuId,
        username: profile?.username ?? `#${osuId}`,
        avatarUrl: profile?.avatarUrl ?? `https://a.ppy.sh/${osuId}`,
        countryCode: profile?.countryCode ?? null,
        isCandidate: candidates.has(osuId),
      };
    };
  }

  // Re-fetches the participants' profiles, 50 per request; onlyMissing:
  // just the ones never fetched, so a freeze keeps the others as they were.
  async syncProfiles(onlyMissing = false): Promise<void> {
    let ids = this.participantIds();
    if (onlyMissing) {
      const known = new Set(
        (await this.tournamentPlayersRepository.find()).map((row) => row.id),
      );
      ids = ids.filter((id) => !known.has(id));
      if (ids.length === 0) {
        return;
      }
    }
    for (let i = 0; i < ids.length; i += USERS_PER_REQUEST) {
      const users = await this.osuApi.getUsers(
        ids.slice(i, i + USERS_PER_REQUEST),
      );
      await this.tournamentPlayersRepository.save(
        users.map((user) => ({
          id: user.id,
          username: user.username,
          avatarUrl: user.avatar_url,
          countryCode: user.country_code ?? null,
        })),
      );
    }
    this.logger.log(`Synced ${ids.length} tournament participants`);
  }
}
