import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { type AdminBadge, api } from '@/lib/api'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'

// Badges of the year to show or hide, e.g. one awarded in 2026 for a
// tournament of late 2025.
export function BadgesAdmin() {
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
      // The tournaments page's badges, and the players (list and pages)
      // carry their visible badges.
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
    return <p className="py-8 text-ink-3">Aucun badge obtenu en 2026.</p>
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
}: {
  badge: AdminBadge
  onHiddenChange: (hidden: boolean) => void
}) {
  return (
    <li
      className={cn(
        'flex flex-col gap-3 border-b border-rule py-3 sm:flex-row sm:items-center sm:gap-6',
        badge.hidden && 'opacity-55',
      )}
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
          <p className="font-medium">{badge.description}</p>
          <p className="text-sm text-ink-3">
            Attribué le {formatDate(badge.awardedAt)} ·{' '}
            {badge.winners.map((winner, index) => (
              <span key={winner.id}>
                {index > 0 && ', '}
                <Link
                  to={`/players/${winner.id}`}
                  className="underline-offset-4 hover:underline"
                >
                  {winner.username}
                </Link>
              </span>
            ))}
          </p>
        </div>
      </div>
      <label className="flex shrink-0 items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          role="switch"
          className="toggle toggle-sm toggle-primary"
          checked={!badge.hidden}
          onChange={(event) => onHiddenChange(!event.target.checked)}
        />
        {badge.hidden ? 'Masqué' : 'Affiché'}
      </label>
    </li>
  )
}
