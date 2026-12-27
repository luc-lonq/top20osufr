import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router'
import { CountryFlag } from '@/components/country-flag'
import { PlayerAvatar } from '@/components/player-avatar'
import { cn } from '@/lib/utils'

const STEPS = [
  { column: 'order-2', height: 'h-20', size: 'text-3xl', medal: 'var(--medal-gold)', delay: '650ms' },
  { column: 'order-1', height: 'h-16', size: 'text-2xl', medal: 'var(--medal-silver)', delay: '350ms' },
  { column: 'order-3', height: 'h-12', size: 'text-xl', medal: 'var(--medal-bronze)', delay: '100ms' },
]

export function Podium({
  steps,
  label,
  className,
}: {
  steps: { label: string; players: PodiumPlayer[] }[]
  label: string
  className?: string
}) {
  return (
    <ol aria-label={label} className={cn('isolate grid grid-cols-3 gap-2', className)}>
      {steps.slice(0, STEPS.length).map((step, index) => {
        const { column, height, size, medal, delay } = STEPS[index]
        const alone = step.players.length === 1
        return (
          <li
            key={step.label}
            className={cn(
              'flex min-w-0 flex-col justify-end gap-2',
              index === 0 && 'podium-winner relative',
              column,
            )}
            style={{ '--podium-delay': delay } as CSSProperties}
          >
            <p
              className={cn(
                'podium-step order-2 flex items-center justify-center rounded-t-lg border-t-[3px] font-display leading-none font-semibold',
                height,
                size,
              )}
              style={{
                borderColor: medal,
                background: `linear-gradient(to bottom, color-mix(in oklab, ${medal} 26%, transparent), color-mix(in oklab, ${medal} 6%, transparent)), var(--color-paper)`,
              }}
            >
              {step.label}
            </p>
            <ul
              className={cn(
                'podium-players order-1 flex min-w-0 flex-col items-center',
                alone ? 'gap-2' : 'gap-1',
              )}
            >
              {step.players.map((player) => (
                <li key={player.id} className="max-w-full">
                  <Entry
                    player={player}
                    alone={alone}
                    first={index === 0}
                  />
                </li>
              ))}
            </ul>
          </li>
        )
      })}
    </ol>
  )
}

export interface PodiumPlayer {
  id: number
  username: string
  avatarUrl: string
  countryCode?: string | null
  onSite: boolean
  detail?: ReactNode
}

function Entry({
  player,
  alone,
  first,
}: {
  player: PodiumPlayer
  alone: boolean
  first: boolean
}) {
  const content = (
    <>
      <PlayerAvatar
        username={player.username}
        avatarUrl={player.avatarUrl}
        className={cn(
          'shrink-0',
          !alone ? 'size-6' : first ? 'size-16' : 'size-12',
        )}
      />
      <span className="flex max-w-full min-w-0 items-center justify-center gap-1.5">
        {player.countryCode && (
          <CountryFlag countryCode={player.countryCode} />
        )}
        <span className="truncate text-sm font-bold">{player.username}</span>
      </span>
    </>
  )
  const className = cn(
    'flex max-w-full min-w-0 items-center underline-offset-4 hover:underline',
    alone ? 'flex-col gap-1' : 'gap-1.5',
  )
  return (
    <div className="flex min-w-0 flex-col items-center">
      {player.onSite ? (
        <Link
          to={`/players/${player.id}`}
          title={player.username}
          className={className}
        >
          {content}
        </Link>
      ) : (
        <a
          href={`https://osu.ppy.sh/users/${player.id}`}
          target="_blank"
          rel="noreferrer"
          title={player.username}
          className={className}
        >
          {content}
          <span className="sr-only"> (profil osu!, nouvel onglet)</span>
        </a>
      )}
      {player.detail && (
        <span className="text-xs text-ink-2">{player.detail}</span>
      )}
    </div>
  )
}
