import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SessionUser } from '../auth/session-user';
import { BALLOT_SIZE, POINT_TIERS } from '../common/vote-rules';
import type { PageDto } from '../players/dto/player.dto';
import { PlayersService } from '../players/players.service';
import { Ballot, BallotEntry } from './ballot.entity';
import {
  AdminBallotDto,
  BallotDto,
  BallotEntryDto,
  MyBallotDto,
  ResultDto,
  ResultsDto,
  VoteStatusDto,
} from './dto/vote.dto';
import { VoteSettings } from './vote-settings.entity';

const VOTE_SETTINGS_ID = 'main';

@Injectable()
export class VotesService {
  constructor(
    @InjectRepository(Ballot)
    private readonly ballotsRepository: Repository<Ballot>,
    @InjectRepository(VoteSettings)
    private readonly settingsRepository: Repository<VoteSettings>,
    private readonly playersService: PlayersService,
  ) {}

  // Open from the switch or once openAt passes, until the switch closes it
  // or closeAt passes.
  async getStatus(): Promise<VoteStatusDto> {
    return this.toStatus(await this.loadSettings());
  }

  async updateStatus(update: {
    open?: boolean;
    openAt?: Date | null;
    closeAt?: Date | null;
  }): Promise<VoteStatusDto> {
    const settings = await this.loadSettings();
    if (update.openAt !== undefined) {
      settings.openAt = update.openAt;
    }
    if (update.closeAt !== undefined) {
      settings.closeAt = update.closeAt;
    }
    if (update.open !== undefined) {
      this.applyOpen(settings, update.open);
    }
    if (
      settings.openAt &&
      settings.closeAt &&
      settings.openAt >= settings.closeAt
    ) {
      throw new BadRequestException(
        'La clôture du vote doit être après son ouverture.',
      );
    }
    await this.settingsRepository.save(settings);
    return this.toStatus(settings);
  }

  // A date already past would undo the switch: opening drops a past close
  // date, closing a past open date.
  private applyOpen(settings: VoteSettings, open: boolean): void {
    settings.open = open;
    const past = (date: Date | null) =>
      date !== null && date.getTime() <= Date.now();
    if (open && past(settings.closeAt)) {
      settings.closeAt = null;
    }
    if (!open && past(settings.openAt)) {
      settings.openAt = null;
    }
  }

  private toStatus(settings: VoteSettings): VoteStatusDto {
    const reached = (date: Date | null) =>
      date !== null && Date.now() >= date.getTime();
    return {
      open:
        (settings.open || reached(settings.openAt)) &&
        !reached(settings.closeAt),
      openAt: settings.openAt,
      closeAt: settings.closeAt,
    };
  }

  private async loadSettings(): Promise<VoteSettings> {
    return (
      (await this.settingsRepository.findOneBy({ id: VOTE_SETTINGS_ID })) ?? {
        id: VOTE_SETTINGS_ID,
        open: false,
        openAt: null,
        closeAt: null,
      }
    );
  }

  // Admin: deletes every ballot (their entries go with them).
  async clearBallots(): Promise<{ deleted: number }> {
    const result = await this.ballotsRepository
      .createQueryBuilder()
      .delete()
      .from(Ballot)
      .execute();
    return { deleted: result.affected ?? 0 };
  }

  async getBallot(voterId: number): Promise<MyBallotDto | null> {
    const ballot = await this.ballotsRepository.findOneBy({ voterId });
    return ballot && toMyDto(ballot);
  }

  // Creates the voter's ballot, or replaces it if they already voted.
  async submitBallot(
    voter: SessionUser,
    entries: BallotEntryDto[],
  ): Promise<MyBallotDto> {
    if (!voter.canVote) {
      throw new ForbiddenException(voter.voteBlockers.join(' '));
    }
    if (!(await this.getStatus()).open) {
      throw new ForbiddenException('Le vote est fermé.');
    }
    await this.validateEntries(entries);

    // Updated in place, in one transaction: an excluded ballot stays
    // excluded, and the old entries go only once the new ones are saved.
    return this.ballotsRepository.manager.transaction(async (manager) => {
      // One submit at a time per voter: parallel ones would each replace the
      // same old entries and all keep their own, counting the voter many times.
      await manager.query('SELECT pg_advisory_xact_lock($1)', [voter.id]);
      const ballots = manager.getRepository(Ballot);
      const existing = await ballots.findOneBy({ voterId: voter.id });
      const ballot = await ballots.save(
        ballots.create({
          ...existing,
          voterId: voter.id,
          voterUsername: voter.username,
          voterCountryCode: voter.countryCode,
          entries: entries.map((entry) => ({
            playerId: entry.playerId,
            points: entry.points,
          })),
        }),
      );
      return toMyDto(ballot);
    });
  }

  // Admin: one page of the ballots, oldest first.
  async getBallots(
    offset: number,
    limit: number,
  ): Promise<PageDto<AdminBallotDto>> {
    const [[ballots, total], players] = await Promise.all([
      this.ballotsRepository.findAndCount({
        order: { createdAt: 'ASC', id: 'ASC' },
        skip: offset,
        take: limit,
      }),
      this.playersService.getPlayers(),
    ]);
    const usernames = new Map(players.map((p) => [p.id, p.username]));
    return {
      items: ballots.map((ballot) => {
        const dto = toDto(ballot);
        return {
          ...dto,
          entries: dto.entries.map((entry) => ({
            ...entry,
            username: usernames.get(entry.playerId) ?? null,
          })),
        };
      }),
      total,
    };
  }

  async setExcluded(id: number, excluded: boolean): Promise<BallotDto> {
    const ballot = await this.ballotsRepository.findOneBy({ id });
    if (!ballot) {
      throw new NotFoundException(`Ballot with ID: ${id} not found`);
    }
    // The voter sees updatedAt: left as is, or it would give the exclusion away.
    await this.ballotsRepository.update(
      { id },
      { excluded, updatedAt: () => '"updatedAt"' },
    );
    return toDto({ ...ballot, excluded });
  }

  async getResults(): Promise<ResultsDto> {
    const [ballots, players] = await Promise.all([
      this.ballotsRepository.find(),
      this.playersService.getPlayers(),
    ]);
    const excluded = ballots.filter((ballot) => ballot.excluded).length;
    const counted = ballots.filter(
      (ballot) => !ballot.excluded && ballot.entries.length === BALLOT_SIZE,
    );
    const playersById = new Map(players.map((p) => [p.id, p]));

    const results = new Map<number, ResultDto>();
    for (const entry of counted.flatMap((ballot) => ballot.entries)) {
      const player = playersById.get(entry.playerId);
      let result = results.get(entry.playerId);
      if (!result) {
        result = {
          playerId: entry.playerId,
          username: player?.username ?? `#${entry.playerId}`,
          avatarUrl: player?.avatarUrl ?? '',
          points: 0,
          votes: 0,
          pointsBreakdown: {},
        };
        results.set(entry.playerId, result);
      }
      result.points += entry.points;
      result.votes += 1;
      result.pointsBreakdown[entry.points] =
        (result.pointsBreakdown[entry.points] ?? 0) + 1;
    }

    return {
      countedBallots: counted.length,
      excludedBallots: excluded,
      incompleteBallots: ballots.length - excluded - counted.length,
      results: [...results.values()].sort(
        (a, b) => b.points - a.points || b.votes - a.votes,
      ),
    };
  }

  private async validateEntries(entries: BallotEntryDto[]): Promise<void> {
    if (
      !Array.isArray(entries) ||
      !entries.every((entry) => typeof entry === 'object' && entry !== null)
    ) {
      throw new BadRequestException('entries must be an array of objects');
    }
    const playerIds = entries.map((entry) => entry.playerId);
    if (new Set(playerIds).size !== playerIds.length) {
      throw new BadRequestException(
        'Un joueur ne peut apparaître qu’une fois.',
      );
    }

    const votable = await this.playersService.getVotablePlayerIds();
    for (const entry of entries) {
      if (!Number.isInteger(entry.playerId) || !votable.has(entry.playerId)) {
        throw new BadRequestException(
          `Le joueur ${entry.playerId} ne peut pas recevoir de vote.`,
        );
      }
    }

    for (const tier of POINT_TIERS) {
      const count = entries.filter((e) => e.points === tier.points).length;
      // Fewer is a ballot still being filled: saved, but not counted.
      if (count > tier.slots) {
        throw new BadRequestException(
          `Le palier ${tier.points} points a au plus ${tier.slots} joueur(s).`,
        );
      }
    }
    const validPoints = new Set(POINT_TIERS.map((tier) => tier.points));
    if (entries.some((entry) => !validPoints.has(entry.points))) {
      throw new BadRequestException('Valeur de points invalide.');
    }
  }
}

function toMyDto(ballot: Ballot): MyBallotDto {
  const dto: MyBallotDto & { excluded?: boolean } = toDto(ballot);
  delete dto.excluded;
  return dto;
}

function toDto(ballot: Ballot): BallotDto {
  return {
    ...ballot,
    // Saved in the voter's place order; the database returns them in any.
    entries: [...ballot.entries]
      .sort((a, b) => b.points - a.points || a.id - b.id)
      .map((entry: BallotEntry) => ({
        playerId: entry.playerId,
        points: entry.points,
      })),
    complete: ballot.entries.length === BALLOT_SIZE,
  };
}
