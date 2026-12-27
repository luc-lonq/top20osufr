import { api, PAGE_SIZE } from '@/lib/api'

export async function fetchPlayersPage(
  page: number,
  votableOnly: boolean,
  search: string,
) {
  const result = await api.players(page * PAGE_SIZE, {
    votableOnly,
    search: search || undefined,
  })
  if (!votableOnly || result.items.length === 0) {
    return result
  }
  const ranked = await api.players(0, {
    ids: result.items.map((player) => player.id),
  })
  const positions = new Map(
    ranked.items.map((player) => [player.id, player.position]),
  )
  return {
    ...result,
    items: result.items.map((player) => ({
      ...player,
      position: positions.get(player.id),
    })),
  }
}
