import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { type AdminBadge, api } from '@/lib/api'
import { formatDate } from '@/lib/format'
import { MANUAL_BADGES } from '@/lib/manual-badges'
import { cn } from '@/lib/utils'

export function BadgesAdmin() {
  return (
    <div className="space-y-10">
      <OfficialBadges />
      <ManualBadges />
    </div>
  )
}

function ManualBadges() {
  const official = useQuery({
    queryKey: ['badges', 'admin'],
    queryFn: api.adminBadges,
  })

  return (
    <section className="space-y-4">
      <h2 className="text-xl">Badges ajoutés</h2>
      <p className="text-ink-2">
        Ajoutés à la main dans le fichier manual-badges.ts, puis publiés avec le
        site.
      </p>
      {MANUAL_BADGES.length === 0 ? (
        <p className="text-ink-2">Aucun badge ajouté.</p>
      ) : (
        <ul className="border-t border-rule-2">
          {MANUAL_BADGES.map((badge) => (
            <BadgeAdminRow
              key={badge.description}
              badge={badge}
              replaced={official.data?.some(
                (other) => other.description === badge.description,
              )}
            />
          ))}
        </ul>
      )}
    </section>
  )
}

function OfficialBadges() {
  const queryClient = useQueryClient()
  const badges = useQuery({
    queryKey: ['badges', 'admin'],
    queryFn: api.adminBadges,
  })
  const setHidden = useMutation({
    mutationFn: ({ imageUrl, hidden }: { imageUrl: string; hidden: boolean }) =>
      api.setBadgeHidden(imageUrl, hidden),
    onSuccess: (updated) => {
      queryClient.setQueryData(['badges', 'admin'], updated)
      queryClient.invalidateQueries({ queryKey: ['badges'], exact: true })
      queryClient.invalidateQueries({ queryKey: ['players'] })
    },
    onError: (error) => toast.error(error.message),
  })

  if (badges.isPending) {
    return <div className="skeleton h-60 w-full" />
  }
  if (badges.error) {
    return <p className="text-error">{badges.error.message}</p>
  }
  if (badges.data.length === 0) {
    return <p className="py-8 text-ink-2">Aucun badge obtenu en 2026.</p>
  }

  return (
    <div className="space-y-4">
      <p className="text-ink-2">
        Un badge masqué n’apparaît plus nulle part sur le site, pour aucun de
        ses gagnants.
      </p>
      <ul className="border-t border-rule-2">
        {badges.data.map((badge) => (
          <BadgeAdminRow
            key={badge.imageUrl}
            badge={badge}
            onHiddenChange={(hidden) =>
              setHidden.mutate({ imageUrl: badge.imageUrl, hidden })
            }
          />
        ))}
      </ul>
    </div>
  )
}

function BadgeAdminRow({
  badge,
  onHiddenChange,
  replaced,
}: {
  badge: AdminBadge
  onHiddenChange?: (hidden: boolean) => void
  replaced?: boolean
}) {
  return (
    <li
      className="flex flex-col gap-3 border-b border-rule py-3 sm:flex-row sm:items-center sm:gap-6"
    >
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <img
          src={badge.imageUrl}
          alt=""
          width={86}
          height={40}
          className={cn('h-10 w-[86px] shrink-0', badge.hidden && 'opacity-40 grayscale')}
        />
        <div className="min-w-0">
          <p className="font-medium">{badge.description}</p>
          <p className="text-sm text-ink-2">
            {onHiddenChange ? 'Attribué' : 'Tournoi gagné'} le{' '}
            {formatDate(badge.awardedAt)} {onHiddenChange ? 'à' : 'par'}{' '}
            {badge.winners.map((winner, index) => (
              <span key={winner.id}>
                {index > 0 && ', '}
                <Link
                  to={`/players/${winner.id}`}
                  className="text-link underline underline-offset-4"
                >
                  {winner.username}
                </Link>
              </span>
            ))}
          </p>
        </div>
      </div>
      {onHiddenChange && (
        <label className="flex shrink-0 items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            role="switch"
            aria-label={`Afficher le badge ${badge.description}`}
            className="toggle toggle-sm toggle-primary"
            checked={!badge.hidden}
            onChange={(event) => onHiddenChange(!event.target.checked)}
          />
          <span aria-hidden className="w-16">
            {badge.hidden ? 'Masqué' : 'Affiché'}
          </span>
        </label>
      )}
      {replaced && (
        <p className="shrink-0 text-sm text-ink-2">
          Le badge officiel est arrivé, tu peux le retirer.
        </p>
      )}
    </li>
  )
}
