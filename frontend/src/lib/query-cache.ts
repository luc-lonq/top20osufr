import {
  dehydrate,
  hydrate,
  QueryClient,
  type DehydratedState,
  type QueryKey,
} from '@tanstack/react-query'
import { api } from '@/lib/api'
import { fetchPlayersPage } from '@/lib/players-page'

const TTL = 30 * 60 * 1000
const STORAGE_KEY = 'query-cache'
const VERSION = import.meta.url
const WRITE_DELAY = 1000

function isShared([name, detail]: QueryKey) {
  switch (name) {
    case 'tournaments':
    case 'world-cups':
    case 'previous-top':
    case 'tiers':
    case 'scores':
      return true
    case 'badges':
      return detail === undefined
    case 'players':
      return detail === 'page' || typeof detail === 'number'
    default:
      return false
  }
}

function restore(client: QueryClient) {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as {
      version: string
      state: DehydratedState
    } | null
    if (saved?.version !== VERSION) {
      return
    }
    hydrate(client, {
      mutations: [],
      queries: saved.state.queries.filter(
        (query) => Date.now() - query.state.dataUpdatedAt < TTL,
      ),
    })
  } catch {
    return
  }
}

function save(client: QueryClient) {
  const state = dehydrate(client, {
    shouldDehydrateMutation: () => false,
    shouldDehydrateQuery: (query) =>
      query.state.status === 'success' &&
      !query.state.isInvalidated &&
      isShared(query.queryKey) &&
      Date.now() - query.state.dataUpdatedAt < TTL,
  })
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: VERSION, state }),
    )
  } catch {
    return
  }
}

function preload(client: QueryClient) {
  const queries = [
    {
      queryKey: ['players', 'page', false, '', 0],
      queryFn: () => fetchPlayersPage(0, false, ''),
    },
    { queryKey: ['scores', 0], queryFn: () => api.topScores(0) },
    { queryKey: ['tournaments'], queryFn: api.tournaments },
    { queryKey: ['world-cups'], queryFn: api.worldCups },
    { queryKey: ['badges'], queryFn: api.badges },
    { queryKey: ['previous-top'], queryFn: api.previousTop },
    { queryKey: ['tiers'], queryFn: api.tiers },
  ]
  for (const query of queries) {
    void client.prefetchQuery<unknown>(query)
  }
}

export function createQueryClient() {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: false,
        staleTime: (query) => (isShared(query.queryKey) ? TTL : 0),
        gcTime: TTL,
      },
    },
  })
  restore(client)

  let timer: number | undefined
  client.getQueryCache().subscribe((event) => {
    if (event.type === 'updated' && timer === undefined) {
      timer = window.setTimeout(() => {
        timer = undefined
        save(client)
      }, WRITE_DELAY)
    }
  })
  window.addEventListener('pagehide', () => {
    if (timer !== undefined) {
      save(client)
    }
  })
  window.setTimeout(() => preload(client), 0)
  return client
}
