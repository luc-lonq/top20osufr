import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { PlayerAvatar } from '@/components/player-avatar'
import { useSession } from '@/hooks/use-session'
import { api, LOGIN_URL, type PointTier } from '@/lib/api'

const WHO_CAN_VOTE = [
  'Avoir au moins 20 000 de playcount total.',
  'Être d’un pays francophone : France, Belgique, Suisse, Luxembourg, Canada et les autres pays ayant le français pour langue officielle.',
  'Être le plus objectif possible, ce n\'est pas un concours de popularité. Les votes "troll" pourront ne pas être comptés.',
]

const WHO_CAN_BE_VOTED = [
  'Au moins 5 000 de playcount cumulé sur l’année.',
  'Être top 10k global le 1er janvier 2027 à 00h00',
  'Ne pas être restricted actuellement, ni l’avoir été 6 mois ou plus cette année pour cheat.',
  "Il est possible de voter pour un joueur d'Outre-Mer",
]

export function HomePage() {
  return (
    <div className="grid items-start gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div className="space-y-12">
        <section className="space-y-5">
          <h1 className="text-page">Top 20 osu! FR 2026</h1>
          <p className="max-w-[60ch] text-ink-2">
            Bienvenue sur le site du vote des 20 meilleurs joueurs français de
            l'année 2026. Avant de voter, tu peux regarder les stats des
            candidats, leur progression depuis le 1er janvier 2026, leurs meilleures
            plays et leurs résultats en tournoi.
          </p>
          <VoteAction />
        </section>

        <section className="space-y-4">
          <h2 className="text-xl">Le vote</h2>
          <p className="max-w-[60ch] text-ink-2">
            A partir du 1 janvier 2027 à 00h00, répartis 20 joueurs dans chaque
            catégorie de point, toutes les catégories doivent être remplies.
            Ton vote peut être modifié à tout moment avant le dimanche 17 janvier 2027 à 23h59, où les votes seront cloturés.
          </p>
          <PointsTable />
        </section>

        <section className="space-y-4">
          <h2 className="text-xl">Qui peut voter</h2>
          <RuleList rules={WHO_CAN_VOTE} />
        </section>

        <section className="space-y-4">
          <h2 className="text-xl">Pour qui voter</h2>
          <RuleList rules={WHO_CAN_BE_VOTED} />
        </section>
      </div>

      <PreviousTop />
    </div>
  )
}

// The action follows the session: log in, vote, or why not.
function VoteAction() {
  const { data: user, isPending } = useSession()
  const secondary = (
    <Link to="/players" className="link-spot font-medium">
      Voir les candidats
    </Link>
  )

  if (isPending) {
    return <div className="skeleton h-10 w-48" />
  }
  if (!user) {
    return (
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
        <a className="btn btn-primary" href={LOGIN_URL}>
          Connexion osu! pour voter
        </a>
        {secondary}
      </div>
    )
  }
  if (!user.canVote) {
    return (
      <div className="space-y-4">
        <p className="max-w-[60ch] text-sm text-ink-2">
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
      <Link className="btn btn-primary" to="/vote">
        Voter
      </Link>
      {secondary}
    </div>
  )
}

// "1re", "3e-4e": the places a tier covers.
function placesLabel(first: number, slots: number): string {
  const last = first + slots - 1
  if (first !== last) {
    return `${first}e-${last}e`
  }
  // "Place" is feminine: 1re, not 1er.
  return first === 1 ? '1re' : `${first}e`
}

// Points per place, from the backend's tiers.
function PointsTable() {
  const { data: tiers, isPending } = useQuery({
    queryKey: ['tiers'],
    queryFn: api.tiers,
    staleTime: Infinity,
  })
  if (isPending || !tiers) {
    return <div className="skeleton h-28 w-full max-w-md" />
  }
  const rows = tiers.map((tier: PointTier, index) => {
    const first = 1 + tiers.slice(0, index).reduce((sum, t) => sum + t.slots, 0)
    return { places: placesLabel(first, tier.slots), points: tier.points }
  })
  return (
    <table className="w-full max-w-md text-sm">
      <thead>
        <tr className="border-b border-rule-2 text-left text-ink-3">
          <th className="py-1.5 font-normal">Places</th>
          <th className="py-1.5 text-right font-normal">Points</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.places} className="border-b border-rule">
            <td className="py-1.5">{row.places}</td>
            <td className="py-1.5 text-right font-medium tabular-nums">
              {row.points}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function RuleList({ rules }: { rules: string[] }) {
  return (
    <ul className="max-w-[60ch] list-disc space-y-1.5 pl-5 marker:text-ink-3">
      {rules.map((rule) => (
        <li key={rule}>{rule}</li>
      ))}
    </ul>
  )
}

// Last year's result, beside this year's vote.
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
    <aside className="well p-5" aria-labelledby="previous-top-title">
      <h2 id="previous-top-title" className="text-xl">
        Le top 20 de 2025
      </h2>
      {error && (
        <p className="mt-4 text-sm text-signal-text">
          Impossible de charger le top 2025.
        </p>
      )}
      {isPending && <div className="skeleton mt-4 h-96 w-full" />}
      {entries && (
        <ol className="mt-4 border-t border-rule-2">
          {entries.map((entry) => (
            <li
              key={entry.osuId}
              className="flex items-center gap-2.5 border-b border-rule py-1.5"
            >
              <span className="w-6 shrink-0 text-sm text-ink-3 tabular-nums">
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
