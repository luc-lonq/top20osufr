import oft2026 from '@/assets/manual-badges/badge_oft2026.png'
import type { AdminBadge, Player, PlayerBadge } from '@/lib/api'

export const MANUAL_BADGES: AdminBadge[] = [
  {
    description: 'osu! French Tournament 2026 Winner',
    imageUrl: oft2026,
    awardedAt: '2026-10-11',
    url: 'https://osu.ppy.sh/community/forums/topics/2233824',
    hidden: false,
    winners: [
      {
        id: 4301976,
        username: 'Hifkil',
        avatarUrl: 'https://a.ppy.sh/4301976',
        countryCode: 'FR',
      },
    ],
  },
]

const newestFirst = (a: PlayerBadge, b: PlayerBadge) =>
  b.awardedAt.localeCompare(a.awardedAt)

function missingFrom(official: PlayerBadge[], manual: AdminBadge[]) {
  return manual.filter(
    (badge) => !official.some((o) => o.description === badge.description),
  )
}

export function playerBadges(player: Pick<Player, 'id' | 'badges'>) {
  const won = MANUAL_BADGES.filter((badge) =>
    badge.winners.some((winner) => winner.id === player.id),
  )
  return [...player.badges, ...missingFrom(player.badges, won)].sort(newestFirst)
}

export function allBadges(official: AdminBadge[]) {
  return [
    ...missingFrom(official, MANUAL_BADGES).sort(newestFirst),
    ...[...official].sort(newestFirst),
  ]
}
