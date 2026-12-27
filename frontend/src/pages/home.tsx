import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { PlayerAvatar } from '@/components/player-avatar'
import { useSession } from '@/hooks/use-session'
import { useSyncStatus } from '@/hooks/use-sync-status'
import { useVoteLocked } from '@/hooks/use-vote-locked'
import { api, LOGIN_URL, type PointTier, type PreviousTopEntry } from '@/lib/api'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { tierColor } from '@/lib/tier-color'

const WHO_CAN_VOTE = [
  'Avoir au moins 20 000 de playcount total.',
  'Être d’un pays francophone : France, Belgique, Suisse, Luxembourg, Canada et les autres pays ayant le français pour langue officielle.',
  'Être le plus objectif possible, ce n’est pas un concours de popularité. Les votes « troll » pourront ne pas être comptés.',
]

const WHO_CAN_BE_VOTED = [
  'Au moins 5 000 de playcount cumulé sur l’année.',
  'Être top 10k global le 1er janvier 2027 à 00h00.',
  'Ne pas être restricted actuellement, ni l’avoir été 6 mois ou plus cette année pour cheat.',
  'Il est possible de voter pour un joueur d’Outre-Mer.',
]

export function HomePage() {
  return (
    <div className="grid items-start gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div className="space-y-10">
        <Hero />
        <Scale />
        <div className="grid gap-8 sm:grid-cols-2">
          <Rules id="who-votes" title="Qui peut voter" rules={WHO_CAN_VOTE} />
          <Rules
            id="who-is-voted"
            title="Joueurs éligibles"
            rules={WHO_CAN_BE_VOTED}
          />
        </div>
      </div>
      <PreviousTop />
    </div>
  )
}

function Hero() {
  return (
    <section className="space-y-4">
      <h1 className="text-page max-w-none">Le retour du Top 20</h1>
      <p className="max-w-[64ch] text-ink-2">
        Bienvenue sur le site du vote des 20 meilleurs joueurs osu! français de
        l’année 2026 !<br></br>Avant de voter, tu peux regarder les stats des candidats,
        leur progression sur toute l'année, avec leurs meilleurs scores et
        résultats lors de tournois.
      </p>
      <Countdown />
      <VoteAction />
    </section>
  )
}

function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return now
}

function Countdown() {
  const now = useNow(15_000)
  const { status: sync } = useSyncStatus()
  const vote = useQuery({ queryKey: ['vote-status'], queryFn: api.voteStatus })
  const open = vote.data?.open ?? false
  const target = open ? vote.data?.closeAt : sync?.freezeAt
  if (!target) {
    return null
  }
  const minutes = Math.floor((new Date(target).getTime() - now) / 60_000)
  if (minutes < 0) {
    return null
  }
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const rest = minutes % 60
  return (
    <div className="well px-4 py-3">
      <p className="font-medium proportional-nums">
        {open ? 'Le vote ferme dans ' : 'Le vote ouvre dans '}
        <span className="max-md:sr-only">
          <strong>{plural(days, 'jour')}</strong>,{' '}
          <strong>{plural(hours, 'heure')}</strong> et{' '}
          <strong>{plural(rest, 'minute')}</strong>
        </span>
        <strong aria-hidden className="whitespace-nowrap md:hidden">
          {days}j {hours}h et {rest}min
        </strong>
      </p>
      <p className="text-sm text-ink-3">
        <time dateTime={target}>{formatWithOffset(target)}</time>
      </p>
    </div>
  )
}

function plural(value: number, unit: string) {
  return `${value}\u00a0${unit}${value > 1 ? 's' : ''}`
}

function formatWithOffset(iso: string) {
  const offset = new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    timeZoneName: 'short',
  })
    .formatToParts(new Date(iso))
    .find((part) => part.type === 'timeZoneName')?.value
  return `${formatDateTime(iso)} (${offset})`
}

function VoteAction() {
  const { data: user, isPending } = useSession()
  const locked = useVoteLocked()
  const secondary = (
    <Link to="/players" className="btn btn-outline border-rule-2">
      Voir les candidats
    </Link>
  )

  if (isPending) {
    return <div className="skeleton h-10 w-64" />
  }
  if (user && !user.canVote) {
    return (
      <div className="space-y-4">
        <p className="max-w-[56ch] text-ink-2">
          <strong className="text-signal-text">Tu ne peux pas voter.</strong>{' '}
          {user.voteBlockers.join(' ')}
        </p>
        {secondary}
      </div>
    )
  }
  if (locked) {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="btn px-8"
            disabled
            aria-describedby="vote-ferme"
          >
            Voter
          </button>
          {secondary}
        </div>
        <p id="vote-ferme" className="text-sm text-ink-2">
          Le vote n’est pas ouvert.
        </p>
      </div>
    )
  }
  return (
    <div className="flex flex-wrap gap-3">
      {user ? (
        <Link className="btn btn-primary px-8" to="/vote">
          Voter
        </Link>
      ) : (
        <a className="btn btn-primary" href={LOGIN_URL}>
          Connexion osu! pour voter
        </a>
      )}
      {secondary}
    </div>
  )
}

function placesLabel(first: number, slots: number): string {
  const last = first + slots - 1
  return first === last ? `#${first}` : `#${first}-${last}`
}

function medalColor(place: number) {
  return (
    ['bg-medal-gold', 'bg-medal-silver', 'bg-medal-bronze'][place - 1] ??
    'bg-medal-none'
  )
}

function Scale() {
  const { data: tiers } = useQuery({
    queryKey: ['tiers'],
    queryFn: api.tiers,
    staleTime: Infinity,
  })
  return (
    <section aria-labelledby="scale-title" className="space-y-3">
      <h2 id="scale-title" className="text-xl">
        Comment voter
      </h2>
      <p className="max-w-[64ch] text-ink-2">
        À partir du vendredi 1er janvier 2027 à 00h00, répartis 20 joueurs dans chaque
        catégorie de point : toutes les catégories doivent être remplies.<br></br>Ta
        sélection peut ensuite être modifiée à tout moment avant le dimanche 17 janvier 
        2027 à 23h59, date où les votes seront clôturés.
      </p>
      {tiers ? (
        <PointLadder tiers={tiers} />
      ) : (
        <div className="skeleton h-56 w-full max-w-md" />
      )}
    </section>
  )
}

function PointLadder({ tiers }: { tiers: PointTier[] }) {
  const max = Math.max(...tiers.map((tier) => tier.points))
  return (
    <ol className="max-w-md">
      {tiers.map((tier, index) => {
        const first =
          1 + tiers.slice(0, index).reduce((sum, t) => sum + t.slots, 0)
        return (
          <li
            key={tier.points}
            className="grid grid-cols-[4.5rem_minmax(0,1fr)_3.5rem] items-center gap-3 py-1 text-sm"
          >
            <span className="text-ink-2 proportional-nums">
              <span className="sr-only">Place </span>
              {placesLabel(first, tier.slots)}
              <span className="sr-only"> :</span>
            </span>
            <span
              aria-hidden
              className="flex h-2.5 gap-0.5"
              style={{ width: `${(tier.points / max) * 100}%` }}
            >
              {Array.from({ length: tier.slots }, (_, slot) => (
                <span
                  key={slot}
                  className={cn(
                    'ladder-bar flex-1 rounded-xs',
                    tierColor(index, tiers.length),
                  )}
                  style={{ animationDelay: `${(first - 1 + slot) * 40}ms` }}
                />
              ))}
            </span>
            <span
              className="ladder-points text-right font-medium"
              style={{ animationDelay: `${(first - 1) * 40}ms` }}
            >
              {tier.points} {tier.points > 1 ? 'pts' : 'pt'}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function Rules({
  id,
  title,
  rules,
}: {
  id: string
  title: string
  rules: string[]
}) {
  return (
    <section aria-labelledby={id} className="space-y-3">
      <h2 id={id} className="text-xl">
        {title}
      </h2>
      <ul className="ruled">
        {rules.map((rule) => (
          <li key={rule} className="py-2 text-sm text-ink-2 proportional-nums">
            {rule}
          </li>
        ))}
      </ul>
    </section>
  )
}

function PreviousTop() {
  const {
    data: entries,
    isPending,
    error,
  } = useQuery({
    queryKey: ['previous-top'],
    queryFn: api.previousTop,
    staleTime: Infinity,
  })

  return (
    <aside className="well p-4 sm:p-5" aria-labelledby="previous-top-title">
      <h2 id="previous-top-title" className="text-xl">
        Classement 2025
      </h2>
      {error && (
        <p className="mt-4 text-sm text-signal-text">
          Impossible de charger le classement 2025.
        </p>
      )}
      {isPending && <div className="skeleton mt-4 h-96 w-full" />}
      {entries && (
        <ol className="ruled mt-3">
          {entries.map((entry, index) => (
            <li
              key={entry.osuId}
              className="relative flex min-h-9 items-center gap-2.5 px-1 py-1 transition-colors hover:bg-paper-3"
            >
              <span className="w-6 shrink-0 text-sm text-ink-3">
                {entry.rank}
              </span>
              <span
                aria-hidden
                className={cn('h-5 w-1 shrink-0 rounded-full', medalColor(index + 1))}
              />
              <PlayerAvatar
                username={entry.username}
                avatarUrl={entry.avatarUrl}
                className="size-6"
              />
              <EntryName entry={entry} />
            </li>
          ))}
        </ol>
      )}
    </aside>
  )
}

function EntryName({
  entry,
  className,
}: {
  entry: PreviousTopEntry
  className?: string
}) {
  const classes = cn(
    'min-w-0 truncate text-sm font-medium proportional-nums after:absolute after:inset-0',
    className,
  )
  return entry.isCandidate ? (
    <Link to={`/players/${entry.osuId}`} className={classes}>
      {entry.username}
    </Link>
  ) : (
    <a
      href={`https://osu.ppy.sh/users/${entry.osuId}`}
      target="_blank"
      rel="noreferrer"
      className={classes}
    >
      {entry.username}
      <span className="sr-only"> (profil osu!, nouvel onglet)</span>
    </a>
  )
}
