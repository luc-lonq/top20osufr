import { Link } from 'react-router'
import { CountryFlag } from '@/components/country-flag'
import { Delta } from '@/components/delta'
import { PlayerAvatar } from '@/components/player-avatar'
import { Badge } from '@/components/ui/badge'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import type { Player } from '@/lib/api'
import { ppGain, rankGain } from '@/lib/evolution'
import { formatNumber, formatRank } from '@/lib/format'
import { cn } from '@/lib/utils'

export function PlayerCard({
  player,
  position,
}: {
  player: Player
  // Position in the current sort, shown as a big number.
  position?: number
}) {
  return (
    <Link
      to={`/players/${player.id}`}
      className={cn(
        'group relative flex flex-col border-2 border-border bg-card shadow-md transition-transform hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-lg',
        !player.votable && 'opacity-60',
      )}
    >
      {/* Tricolour band */}
      <div className="flex h-1.5">
        <span className="flex-1 bg-primary" />
        <span className="flex-1 bg-card" />
        <span className="flex-1 bg-secondary" />
      </div>

      <div className="flex items-center gap-3 p-4 pb-3">
        <PlayerAvatar
          username={player.username}
          avatarUrl={player.avatarUrl}
          className="size-14 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-black group-hover:text-primary">
            {player.username}
          </p>
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <span className="text-muted-foreground">
              <CountryFlag countryCode={player.countryCode} />{' '}
              <span className="font-mono font-bold text-foreground">
                {formatRank(player.countryRank)}
              </span>{' '}
              {player.countryCode}
            </span>
            <Delta
              value={rankGain(player.countryRank, player.previous?.countryRank)}
            />
          </p>
        </div>
        {position !== undefined && (
          <span className="font-mono text-3xl font-bold text-muted-foreground/40">
            {position}
          </span>
        )}
      </div>

      <dl className="grid grid-cols-2 border-t-2 border-border">
        <div className="border-r-2 border-border p-3">
          <dt className="text-[10px] font-semibold uppercase text-muted-foreground">
            Rang global
          </dt>
          <dd className="font-mono text-lg font-bold">
            {formatRank(player.globalRank)}
          </dd>
          <dd>
            <Delta
              value={rankGain(player.globalRank, player.previous?.globalRank)}
            />
          </dd>
        </div>
        <div className="p-3">
          <dt className="text-[10px] font-semibold uppercase text-muted-foreground">
            Performance
          </dt>
          <dd className="font-mono text-lg font-bold text-primary">
            {formatNumber(player.pp)}pp
          </dd>
          <dd>
            <Delta value={ppGain(player)} suffix="pp" />
          </dd>
        </div>
      </dl>

      <div className="mt-auto flex items-center justify-between gap-2 border-t-2 border-border px-3 py-2">
        <span className="text-xs">
          <span className="font-mono font-bold">
            {formatNumber(player.yearPlayCount)}
          </span>{' '}
          <span className="text-muted-foreground">plays en 2026</span>
        </span>
        {player.votable ? (
          <Badge>Éligible</Badge>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <Badge variant="destructive">Non éligible</Badge>
            </TooltipTrigger>
            <TooltipContent>
              {player.ineligibilityReasons.join(' · ')}
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </Link>
  )
}
