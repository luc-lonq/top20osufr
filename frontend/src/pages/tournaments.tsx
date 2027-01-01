import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { CountryFlag } from '@/components/country-flag'
import { PlayerAvatar } from '@/components/player-avatar'
import { Podium } from '@/components/podium'
import { TournamentPicker } from '@/components/tournament-picker'
import {
  api,
  type AdminBadge,
  type Tournament,
  type TournamentStanding,
  type WorldCup,
} from '@/lib/api'
import { formatDate, formatPlacement } from '@/lib/format'
import { allBadges } from '@/lib/manual-badges'
import { cn } from '@/lib/utils'

interface PlaceBlock {
  label: string | null
  results: TournamentStanding[]
}

const WORLD_CUPS_TAB = 'equipes-de-france'
const BADGES_TAB = 'badges'
const SHORT_NAMES: Record<string, string> = {
  'oft-2026': 'osu! French Tournament',
  'lan-montpellier-2026': 'French LAN Montpellier',
  'sorbonne-2026': 'Play Sorbonne Festival',
}
const PLAYER_GRID =
  'grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-x-4 gap-y-0.5'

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
  const [params, setParams] = useSearchParams()
  const selected =
    [...(tournaments ?? []).map((t) => t.slug), WORLD_CUPS_TAB, BADGES_TAB].find(
      (slug) => slug === params.get('t'),
    ) ?? tournaments?.[0]?.slug
  const select = (slug: string) => setParams({ t: slug }, { replace: true })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="text-page max-md:sr-only">Tournois</h1>
        {tournaments && selected && tournaments.length > 0 && (
          <TournamentTabs
            tournaments={tournaments}
            selected={selected}
            onSelect={select}
          />
        )}
      </div>

      {error && <p className="text-error">{error.message}</p>}
      {isPending && <div className="skeleton h-96 w-full" />}
      {tournaments && selected && tournaments.length > 0 && (
        <TournamentView
          tournament={tournaments.find((t) => t.slug === selected)}
          selected={selected}
          worldCups={worldCups.data}
          badges={badges}
        />
      )}
    </div>
  )
}

function tabGroups(tournaments: Tournament[]) {
  return [
    {
      label: 'Tournois',
      items: tournaments.map((t) => ({
        slug: t.slug,
        name: t.name,
        short:
          SHORT_NAMES[t.slug] ??
          t.name.replace(/^osu! /, '').replace(/ \d{4}$/, ''),
      })),
    },
    {
      label: 'Autres',
      items: [
        {
          slug: WORLD_CUPS_TAB,
          name: 'Équipes de France',
          short: 'Équipes de France',
        },
        { slug: BADGES_TAB, name: 'Badges', short: 'Badges' },
      ],
    },
  ]
}

function TournamentTabs({
  tournaments,
  selected,
  onSelect,
}: {
  tournaments: Tournament[]
  selected: string
  onSelect: (slug: string) => void
}) {
  const groups = tabGroups(tournaments)
  return (
    <>
      <TournamentPicker
        groups={groups}
        selected={selected}
        onSelect={onSelect}
        className="w-full lg:hidden"
      />

      <nav
        aria-label="Choisir un tournoi"
        className="hidden items-center gap-3 lg:flex"
      >
        {groups.map((group) => (
          <ul
            key={group.label}
            aria-label={group.label}
            className="flex gap-1 not-first:border-l not-first:border-rule-2 not-first:pl-3"
          >
            {group.items.map((item) => (
              <li key={item.slug}>
                <button
                  type="button"
                  aria-current={item.slug === selected ? 'true' : undefined}
                  onClick={() => onSelect(item.slug)}
                  className={cn(
                    'min-h-9 cursor-pointer rounded-field px-3 py-1.5 text-sm transition-colors',
                    item.slug === selected
                      ? 'bg-primary font-bold text-primary-content'
                      : 'text-ink-2 hover:bg-paper-3 hover:text-ink',
                  )}
                >
                  {item.short}
                </button>
              </li>
            ))}
          </ul>
        ))}
      </nav>
    </>
  )
}

function TournamentView({
  tournament,
  selected,
  worldCups,
  badges,
}: {
  tournament: Tournament | undefined
  selected: string
  worldCups: WorldCup[] | undefined
  badges: { data?: AdminBadge[]; error: Error | null }
}) {
  return (
    <div className="min-w-0">
      {tournament && (
          <TournamentResults key={tournament.slug} tournament={tournament} />
        )}
      {selected === WORLD_CUPS_TAB &&
        (worldCups ? (
          <NationalTeams cups={worldCups} />
        ) : (
          <div className="skeleton h-72 w-full" />
        ))}
      {selected === BADGES_TAB && (
        <>
          {badges.error && (
            <p className="text-error">{badges.error.message}</p>
          )}
          {badges.data ? (
            <BadgeWinners wins={allBadges(badges.data)} />
          ) : (
            !badges.error && <div className="skeleton h-72 w-full" />
          )}
        </>
      )}
    </div>
  )
}

function NationalTeams({ cups }: { cups: WorldCup[] }) {
  return (
    <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
      {cups.map((cup) => (
        <section key={cup.slug} className="space-y-3">
          <div>
            <h2 className="max-w-none text-lg">{cup.name}</h2>
            <p className="mt-1 text-2xl font-bold">
              <span className="sr-only">Place de la France : </span>
              {formatPlacement(cup.placement)}
            </p>
          </div>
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

function BadgeWinners({ wins }: { wins: AdminBadge[] }) {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h2 className="max-w-none text-xl">Badges de tournoi 2026</h2>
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
  const dates = [tournament.startDate, tournament.endDate]
    .filter((date): date is string => date !== null)
    .map(formatDate)

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="space-y-1 text-center">
        <h2 className="max-w-none text-2xl">{tournament.name}</h2>
        {tournament.format && (
          <p className="text-sm font-medium">{tournament.format}</p>
        )}
        <p className="flex flex-wrap items-baseline justify-center gap-x-5 gap-y-1 text-sm text-ink-2">
          {dates.length > 0 && <span>{[...new Set(dates)].join(' au ')}</span>}
          <span>
            {tournament.results.length} joueur
            {tournament.results.length > 1 && 's'}
          </span>
        </p>
        <a
          href={tournament.url}
          target="_blank"
          rel="noreferrer"
          className="btn btn-primary mt-3 px-6"
        >
          Forum Post
          <span className="sr-only"> (nouvel onglet)</span>
        </a>
      </div>

      <Standings results={ranked} showSeed={tournament.hasQualifiers} />

      {outInQualifiers.length > 0 && (
        <details>
          <summary className="cursor-pointer py-1 text-sm font-medium text-ink-2 hover:text-ink">
            Éliminés en qualifications ({outInQualifiers.length})
          </summary>
          <ul className={cn('mt-2', PLAYER_GRID)}>
            {outInQualifiers.map((result) => (
              <li key={result.osuId}>
                <StandingCell result={result} showSeed />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}

function placeBlocks(results: TournamentStanding[]): PlaceBlock[] {
  const places = new Map<string, TournamentStanding[]>()
  for (const result of results) {
    if (result.placement) {
      const label = formatPlacement(result.placement)
      places.set(label, [...(places.get(label) ?? []), result])
    }
  }
  const blocks: PlaceBlock[] = []
  let singles: TournamentStanding[] = []
  const flush = () => {
    if (singles.length >= 4) {
      blocks.push({ label: null, results: singles })
    } else {
      for (const result of singles) {
        blocks.push({
          label: formatPlacement(result.placement!),
          results: [result],
        })
      }
    }
    singles = []
  }
  for (const [label, group] of places) {
    const [from, to] = group[0].placement!
    if (from === to && to > 3 && group.length === 1) {
      singles.push(group[0])
    } else {
      flush()
      blocks.push({ label, results: group })
    }
  }
  flush()
  return blocks
}

function Standings({
  results,
  showSeed,
}: {
  results: TournamentStanding[]
  showSeed: boolean
}) {
  const blocks = placeBlocks(results)
  const top = blocks.filter(
    (block) => block.label !== null && block.results[0].placement![0] <= 3,
  )
  const hasPodium =
    top.map((block) => block.results[0].placement![0]).join() === '1,2,3'
  const rows = hasPodium ? blocks.filter((b) => !top.includes(b)) : blocks

  return (
    <div className="space-y-3">
      {hasPodium && (
        <Podium
          label="Podium"
          className="mx-auto max-w-2xl"
          steps={top.map((block) => ({
            label: block.label!,
            players: block.results.map((result) => ({
              id: result.osuId,
              username: result.username,
              avatarUrl: result.avatarUrl,
              countryCode: result.countryCode,
              onSite: result.isCandidate,
              detail:
                showSeed && result.seed !== null ? `seed ${result.seed}` : null,
            })),
          }))}
        />
      )}
      <ol className="divide-y divide-rule border-y border-rule">
        {rows.map((block) => {
          if (block.label === null) {
            return (
              <li key={block.results[0].osuId} className="py-2">
                <ol className={PLAYER_GRID}>
                  {block.results.map((result) => (
                    <li key={result.osuId} className="flex items-center gap-2">
                      <span className="w-10 shrink-0 text-sm font-bold">
                        {formatPlacement(result.placement!)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <StandingCell result={result} showSeed={showSeed} />
                      </div>
                    </li>
                  ))}
                </ol>
              </li>
            )
          }
          const podium = block.results[0].placement![1] <= 3
          return (
            <li key={block.label} className="flex items-center gap-3 py-1.5">
              <h3
                className={cn(
                  'w-20 shrink-0 font-sans font-bold',
                  podium ? 'text-2xl' : 'text-base',
                )}
              >
                {block.label}
              </h3>
              <ul className={cn('min-w-0 flex-1', PLAYER_GRID)}>
                {block.results.map((result) => (
                  <li key={result.osuId}>
                    <StandingCell
                      result={result}
                      showSeed={showSeed}
                      large={podium}
                    />
                  </li>
                ))}
              </ul>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function StandingCell({
  result,
  showSeed,
  large = false,
}: {
  result: TournamentStanding
  showSeed: boolean
  large?: boolean
}) {
  return (
    <div
      className={cn(
        'flex items-center gap-2 text-sm',
        large ? 'h-11 text-base' : 'h-8',
      )}
    >
      <PlayerName
        result={result}
        avatarClassName={large ? 'size-9' : 'size-6'}
      />
      {showSeed && result.seed !== null && (
        <span className="shrink-0 text-xs text-ink-2">seed {result.seed}</span>
      )}
    </div>
  )
}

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
    'flex w-fit min-w-0 max-w-full items-center gap-2 font-medium underline-offset-4 hover:underline'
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
      <span className="sr-only">(profil osu!, nouvel onglet)</span>
    </a>
  )
}
