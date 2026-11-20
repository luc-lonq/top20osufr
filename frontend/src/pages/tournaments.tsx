import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { CountryFlag } from '@/components/country-flag'
import { PlayerAvatar } from '@/components/player-avatar'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  api,
  type AdminBadge,
  type Tournament,
  type TournamentStanding,
  type WorldCup,
} from '@/lib/api'
import { formatPlace } from '@/lib/format'
import { cn } from '@/lib/utils'

const WORLD_CUPS_TAB = 'equipes-de-france'
const BADGES_TAB = 'badges'

export function TournamentsPage() {
  const {
    data: tournaments,
    isPending,
    error,
  } = useQuery({
    queryKey: ['tournaments'],
    queryFn: api.tournaments,
  })
  const worldCups = useQuery({
    queryKey: ['world-cups'],
    queryFn: api.worldCups,
  })
  const badges = useQuery({
    queryKey: ['badges'],
    queryFn: api.badges,
  })
  // The open tournament lives in the URL, so it can be linked.
  const [params, setParams] = useSearchParams()

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h1 className="text-page">Tournois 2026</h1>
      </div>

      {error && <p className="text-destructive">{error.message}</p>}
      {isPending && <Skeleton className="h-96 w-full" />}
      {tournaments && tournaments.length > 0 && (
        <TournamentView
          tournaments={tournaments}
          // An unknown slug in the URL falls back to the latest tournament.
          selected={
            [
              ...tournaments.map((t) => t.slug),
              WORLD_CUPS_TAB,
              BADGES_TAB,
            ].find((slug) => slug === params.get('t')) ?? tournaments[0].slug
          }
          onSelect={(slug) => setParams({ t: slug }, { replace: true })}
          worldCups={worldCups.data}
          badges={badges}
        />
      )}
    </div>
  )
}

function TournamentView({
  tournaments,
  selected,
  onSelect,
  worldCups,
  badges,
}: {
  tournaments: Tournament[]
  selected: string
  onSelect: (slug: string) => void
  worldCups: WorldCup[] | undefined
  badges: { data?: AdminBadge[]; error: Error | null }
}) {
  const tournament = tournaments.find((t) => t.slug === selected)
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Select value={selected} onValueChange={onSelect}>
          <SelectTrigger
            aria-label="Choisir un tournoi"
            className="h-11! w-full bg-paper-2 px-4 text-base font-medium sm:w-auto sm:min-w-96"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            <SelectGroup>
              <SelectLabel>Tournois</SelectLabel>
              {tournaments.map((t) => (
                <SelectItem
                  key={t.slug}
                  value={t.slug}
                  className="py-2 text-sm"
                >
                  {t.name}
                </SelectItem>
              ))}
            </SelectGroup>
            <SelectSeparator />
            <SelectItem value={WORLD_CUPS_TAB} className="py-2 text-sm">
              Équipes de France
            </SelectItem>
            <SelectItem value={BADGES_TAB} className="py-2 text-sm">
              Badges
            </SelectItem>
          </SelectContent>
        </Select>
        {tournament && (
          <a
            href={tournament.url}
            target="_blank"
            rel="noreferrer"
            className="link-spot text-sm font-medium"
          >
            Page du tournoi
          </a>
        )}
      </div>

      {tournament && <TournamentResults tournament={tournament} />}
      {selected === WORLD_CUPS_TAB &&
        (worldCups ? (
          <NationalTeams cups={worldCups} />
        ) : (
          <Skeleton className="h-72 w-full" />
        ))}
      {selected === BADGES_TAB && (
        <>
          {badges.error && (
            <p className="text-destructive">{badges.error.message}</p>
          )}
          {badges.data ? (
            <BadgeWinners wins={badges.data} />
          ) : (
            !badges.error && <Skeleton className="h-72 w-full" />
          )}
        </>
      )}
    </div>
  )
}

// The French team of each world cup, side by side.
function NationalTeams({ cups }: { cups: WorldCup[] }) {
  return (
    <div className="grid gap-x-8 gap-y-10 md:grid-cols-3">
      {cups.map((cup) => (
        <section key={cup.slug} className="space-y-3">
          <h2 className="max-w-none text-xl">{cup.name}</h2>
          <ul className="border-t border-rule-2">
            {cup.team.map((player) => (
              <li
                key={player.osuId}
                className="border-b border-rule py-1.5 text-sm"
              >
                <PlayerName result={player} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

// The French players' badges of the year, the latest first (grouped by
// the backend: teammates share a badge).
function BadgeWinners({ wins }: { wins: AdminBadge[] }) {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h2 className="max-w-none text-2xl">Badges de tournoi 2026</h2>
        {wins.length === 0 && (
          <p className="text-ink-2">
            Aucun joueur français n’a encore gagné de badge cette année.
          </p>
        )}
      </div>
      {wins.length > 0 && (
        <ul className="border-t border-rule-2">
          {wins.map(({ winners, ...badge }) => (
            <li
              key={badge.imageUrl}
              className="flex flex-col gap-3 border-b border-rule py-4 sm:flex-row sm:items-center sm:gap-6"
            >
              <div className="flex min-w-0 flex-1 items-center gap-4">
                <img
                  src={badge.imageUrl}
                  alt=""
                  width={86}
                  height={40}
                  className="h-10 w-[86px] shrink-0"
                />
                <div className="min-w-0">
                  {badge.url ? (
                    <a
                      href={badge.url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {badge.description}
                    </a>
                  ) : (
                    <p className="font-medium">{badge.description}</p>
                  )}
                </div>
              </div>
              <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm sm:max-w-[50%] sm:justify-end">
                {winners.map((player) => (
                  <li key={player.id}>
                    <PlayerName
                      result={{
                        osuId: player.id,
                        username: player.username,
                        avatarUrl: player.avatarUrl,
                        countryCode: player.countryCode,
                        isCandidate: true,
                      }}
                    />
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function TournamentResults({ tournament }: { tournament: Tournament }) {
  const ranked = tournament.results.filter((r) => r.placement !== null)
  const outInQualifiers = tournament.results.filter((r) => r.placement === null)

  return (
    <div className="space-y-8">
      <h2 className="sr-only">{tournament.name}</h2>
      <Standings results={ranked} showSeed={tournament.hasQualifiers} />

      {outInQualifiers.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer text-sm font-medium text-ink-2 hover:text-ink">
            Éliminés en qualifications ({outInQualifiers.length})
          </summary>
          <div className="mt-4">
            <StandingColumns results={outInQualifiers} showSeed />
          </div>
        </details>
      )}
    </div>
  )
}

function placementLabel(placement: TournamentStanding['placement']): string {
  if (!placement) {
    return 'Qualifs'
  }
  const [from, to] = placement
  return from === to ? formatPlace(from) : `${from}e-${to}e`
}

// The podium side by side, then everyone else in columns.
function Standings({
  results,
  showSeed,
}: {
  results: TournamentStanding[]
  showSeed: boolean
}) {
  const podium = results.filter(
    (r) => r.placement !== null && r.placement[1] <= 3,
  )
  const rest = results.filter((r) => !podium.includes(r))
  return (
    <div className="space-y-6">
      <ol className="grid gap-2 sm:grid-cols-3 sm:gap-3">
        {podium.map((result) => (
          <li
            key={result.osuId}
            className="flex items-center gap-3 border-t border-rule-2 bg-paper-2 px-3 py-2.5 sm:gap-4 sm:px-4 sm:py-3"
          >
            <span className="w-11 shrink-0 font-display text-2xl leading-none sm:w-auto sm:text-3xl">
              {placementLabel(result.placement)}
            </span>
            <div className="min-w-0 sm:text-lg">
              <PlayerName result={result} avatarClassName="size-9" />
              {showSeed && result.seed !== null && (
                <p className="mt-0.5 text-sm text-ink-3">Seed #{result.seed}</p>
              )}
            </div>
          </li>
        ))}
      </ol>
      <StandingColumns results={rest} showSeed={showSeed} />
    </div>
  )
}

// Compact rows read top to bottom, column after column.
function StandingColumns({
  results,
  showSeed,
}: {
  results: TournamentStanding[]
  showSeed: boolean
}) {
  return (
    <ol className="gap-x-8 sm:columns-2 lg:columns-3 xl:columns-4">
      {results.map((result) => (
        <li
          key={result.osuId}
          className="flex break-inside-avoid items-center gap-3 border-b border-rule py-1.5 text-sm"
        >
          <span className="w-14 shrink-0 text-ink-3">
            {placementLabel(result.placement)}
          </span>
          <div className="min-w-0 flex-1">
            <PlayerName result={result} />
          </div>
          {showSeed && result.seed !== null && (
            <span className="shrink-0 text-xs text-ink-3">#{result.seed}</span>
          )}
        </li>
      ))}
    </ol>
  )
}

// Candidates open their player page; others their osu! profile.
function PlayerName({
  result,
  avatarClassName = 'size-6',
}: {
  result: Pick<
    TournamentStanding,
    'osuId' | 'username' | 'avatarUrl' | 'countryCode' | 'isCandidate'
  >
  avatarClassName?: string
}) {
  const content = (
    <>
      <PlayerAvatar
        username={result.username}
        avatarUrl={result.avatarUrl}
        className={cn('shrink-0', avatarClassName)}
      />
      {result.countryCode && <CountryFlag countryCode={result.countryCode} />}
      <span className="truncate">{result.username}</span>
    </>
  )
  const className =
    'flex w-fit max-w-full items-center gap-2 font-medium underline-offset-4 hover:underline'
  return result.isCandidate ? (
    <Link to={`/players/${result.osuId}`} className={className}>
      {content}
    </Link>
  ) : (
    <a
      href={`https://osu.ppy.sh/users/${result.osuId}`}
      target="_blank"
      rel="noreferrer"
      className={cn(className, 'text-ink-2')}
    >
      {content}
    </a>
  )
}
