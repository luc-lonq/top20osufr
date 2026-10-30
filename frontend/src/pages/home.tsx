import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { PlayerAvatar } from '@/components/player-avatar'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useSession } from '@/hooks/use-session'
import { api, LOGIN_URL } from '@/lib/api'

// Points given to each of the 20 places of a ballot.
const LADDER = [10, 9, 8, 8, 7, 7, 6, 6, 5, 5, 4, 4, 4, 3, 3, 3, 2, 2, 2, 2]
const LADDER_TOTAL = LADDER.reduce((sum, points) => sum + points, 0)

const STEPS = [
  {
    title: 'Connecte-toi avec osu!',
    text: 'Il faut au moins 20 000 de playcount total et être d’un pays francophone.',
  },
  {
    title: 'Place tes joueurs',
    text: 'Glisse-les sur les 20 places, de 10 à 2 points. Toutes les places doivent être remplies.',
  },
  {
    title: 'Envoie ton bulletin',
    text: 'Tu peux le modifier ensuite : seul ton dernier bulletin compte.',
  },
]

const RULES = [
  'Impossible de voter pour un joueur restricted au moins 6 mois cette année pour cheat.',
  'Impossible de voter pour un joueur ayant moins de 5 000 de playcount cumulé sur l’année.',
  'Impossible de voter pour un joueur actuellement restricted.',
  'Impossible de voter pour un joueur n’ayant jamais été sous les 9 999 BWS durant l’année.',
  'Il faut au moins 20 000 de playcount total pour pouvoir voter.',
  'Seuls les francophones peuvent voter : France, Belgique, Suisse, Luxembourg, Canada et les autres pays ayant le français pour langue officielle.',
  'Il est possible de voter pour un joueur d’Outre-Mer.',
  'Soyez le plus objectif possible : ce n’est pas un concours de popularité. Les votes «\u00a0troll\u00a0» pourront ne pas être comptés.',
]

const SECTION_HEAD = 'text-[clamp(2rem,4vw,3rem)]'

export function HomePage() {
  return (
    <div className="space-y-28">
      <Hero />
      <Ladder />
      <Steps />
      <Rules />
    </div>
  )
}

function Hero() {
  return (
    <section className="grid items-start gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div className="space-y-7 lg:pt-6">
        <h1 className="max-w-[16ch] text-hero">
          Le top 20 osu! français de 2026
        </h1>
        <p className="max-w-[48ch] text-lg text-ink-2">
          Consulte les stats des candidats, leur progression depuis le 1er
          janvier et leurs meilleures plays de l’année, puis vote pour les 20
          joueurs qui ont le plus marqué 2026.
        </p>
        <VoteAction />
      </div>
      <PreviousTop />
    </section>
  )
}

// The hero's action follows the session: log in, vote, or why not.
function VoteAction() {
  const { data: user, isPending } = useSession()
  const secondary = (
    <Link to="/players" className="link-spot font-medium">
      Voir les joueurs
    </Link>
  )

  if (isPending) {
    return <Skeleton className="h-10 w-48" />
  }
  if (!user) {
    return (
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
        <Button asChild size="lg">
          <a href={LOGIN_URL}>Connexion osu! pour voter</a>
        </Button>
        {secondary}
      </div>
    )
  }
  if (!user.canVote) {
    return (
      <div className="space-y-4">
        <p className="max-w-[48ch] text-sm text-ink-2">
          <span className="font-medium text-signal-text">
            Tu ne peux pas voter.
          </span>{' '}
          {user.voteBlockers.join(' ')}
        </p>
        {secondary}
      </div>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
      <Button asChild size="lg">
        <Link to="/vote">Voter</Link>
      </Button>
      {secondary}
    </div>
  )
}

// Last year's result, beside this year's title.
function PreviousTop() {
  const { data: entries, isPending, error } = useQuery({
    queryKey: ['previous-top'],
    queryFn: api.previousTop,
    staleTime: Infinity,
  })

  return (
    <aside className="well p-6" aria-labelledby="previous-top-title">
      <h2 id="previous-top-title" className="text-xl">
        Le top 20 de 2025
      </h2>
      {error && (
        <p className="mt-5 text-sm text-signal-text">
          Impossible de charger le top 2025.
        </p>
      )}
      {isPending && <Skeleton className="mt-5 h-96 w-full" />}
      {entries && (
        <ol className="mt-5 grid auto-cols-[minmax(0,1fr)] grid-flow-col grid-rows-20 gap-x-6 border-t border-rule-2 sm:grid-rows-10">
          {entries.map((entry) => (
            <li
              key={entry.osuId}
              className="flex items-center gap-2.5 border-b border-rule py-1.5"
            >
              <span className="w-6 shrink-0 font-display text-base leading-none text-ink-3">
                {entry.rank}
              </span>
              <PlayerAvatar
                username={entry.username}
                avatarUrl={entry.avatarUrl}
                className="size-6 shrink-0"
              />
              {entry.isCandidate ? (
                <Link
                  to={`/players/${entry.osuId}`}
                  className="min-w-0 truncate text-sm font-medium underline-offset-4 hover:underline"
                >
                  {entry.username}
                </Link>
              ) : (
                <a
                  href={`https://osu.ppy.sh/users/${entry.osuId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="min-w-0 truncate text-sm font-medium text-ink-2 underline-offset-4 hover:underline"
                >
                  {entry.username}
                </a>
              )}
            </li>
          ))}
        </ol>
      )}
    </aside>
  )
}

// The 20 places of a ballot and the points each one gives.
function Ladder() {
  return (
    <section className="space-y-8">
      <div className="grid items-end gap-x-16 gap-y-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <h2 className={SECTION_HEAD}>
          {LADDER_TOTAL} points à répartir sur 20 places
        </h2>
        <p className="max-w-[48ch] text-ink-2">
          Ton bulletin classe 20 joueurs : toutes les places doivent être
          remplies.
        </p>
      </div>
      <ol className="grid grid-cols-5 gap-x-3 border-t border-rule-2 sm:grid-cols-10 xl:grid-cols-20">
        {LADDER.map((points, index) => (
          <li key={index} className="border-b border-rule pt-3 pb-4">
            <span className="block text-xs text-ink-3">
              {index + 1}
              {index === 0 ? 're' : 'e'}
            </span>
            <span className="mt-2 block font-display text-[2rem] leading-none">
              {points}
            </span>
            <span className="sr-only"> points</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Steps() {
  return (
    <section className="space-y-8">
      <h2 className={SECTION_HEAD}>Comment voter</h2>
      <ol className="grid gap-x-10 gap-y-8 md:grid-cols-3">
        {STEPS.map((step, index) => (
          <li
            key={step.title}
            className="space-y-3 border-t border-rule-2 pt-5"
          >
            <span className="block font-display text-[2.5rem] leading-none text-ink-3">
              {index + 1}
            </span>
            <h3 className="text-lg">{step.title}</h3>
            <p className="text-ink-2">{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Rules() {
  return (
    <section className="grid gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
      <h2 className={SECTION_HEAD}>Règles du vote</h2>
      <ol className="ruled border-b border-b-rule">
        {RULES.map((rule, index) => (
          <li
            key={rule}
            className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-2 py-3.5"
          >
            <span className="text-ink-3">{index + 1}</span>
            <span className="max-w-[65ch]">{rule}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
