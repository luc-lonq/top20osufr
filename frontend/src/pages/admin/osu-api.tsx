import { useQuery } from '@tanstack/react-query'
import fr from 'apexcharts/dist/locales/fr.json'
import { useTheme } from 'next-themes'
import { lazy, Suspense, useState } from 'react'
import { api, type OsuApiUsageBucket, type OsuPriority } from '@/lib/api'
import { formatDuration, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

// ApexCharts is heavy: loaded only when an admin opens this tab.
const Chart = lazy(() => import('react-apexcharts'))

const MINUTE = 60_000
// How far back each chart goes, and how many minutes each point sums.
const CHARTS = [
  { title: 'Dernière heure', minutes: 60, bucket: 1 },
  { title: '24 dernières heures', minutes: 24 * 60, bucket: 15 },
  { title: '7 derniers jours', minutes: 7 * 24 * 60, bucket: 60 },
]

const TYPES: {
  priority: OsuPriority
  name: string
  light: string
  dark: string
}[] = [
  { priority: 'players', name: 'Joueurs', light: '#257de0', dark: '#338ced' },
  { priority: 'plays', name: 'Plays', light: '#f47230', dark: '#e76624' },
  {
    priority: 'starRatings',
    name: 'Star ratings',
    light: '#00b894',
    dark: '#00a888',
  },
  { priority: 'auth', name: 'Token app', light: '#f2a600', dark: '#d28e05' },
  { priority: 'login', name: 'Connexions', light: '#ee7fac', dark: '#e24d8b' },
]

// How many requests the backend sends to the osu! API.
export function OsuApiAdmin() {
  return (
    <div className="space-y-6">
      {CHARTS.map((chart) => (
        <UsageChart key={chart.title} {...chart} />
      ))}
    </div>
  )
}

function UsageChart({
  title,
  minutes,
  bucket,
}: {
  title: string
  minutes: number
  bucket: number
}) {
  const { resolvedTheme } = useTheme()
  const dark = resolvedTheme !== 'light'
  // Start of the point clicked, whose requests are listed.
  const [selected, setSelected] = useState<number | null>(null)
  const bucketMs = bucket * MINUTE
  const points = minutes / bucket
  const usage = useQuery({
    queryKey: ['osu-api-usage', minutes, bucket],
    // The window ends with the current bucket; `start` keeps it for the
    // render.
    queryFn: async () => {
      const start =
        Math.floor(Date.now() / bucketMs) * bucketMs - (points - 1) * bucketMs
      const buckets = await api.osuApiUsage(
        new Date(start).toISOString(),
        bucket,
      )
      return { start, buckets }
    },
    // A new point each bucket.
    refetchInterval: bucketMs,
  })

  if (usage.isPending) {
    return <div className="skeleton h-80 w-full" />
  }
  if (usage.error) {
    return <p className="text-error">{usage.error.message}</p>
  }

  const { start, buckets } = usage.data
  const counts = new Map(
    buckets.map((row) => [
      `${new Date(row.time).getTime()} ${row.priority}`,
      row.requests,
    ]),
  )
  const times = Array.from(
    { length: points },
    (_, index) => start + index * bucketMs,
  )
  // Requests of the given types at each point (0 when none).
  const line = (priorities: OsuPriority[]) =>
    times.map((x) => ({
      x,
      y: priorities.reduce(
        (total, priority) => total + (counts.get(`${x} ${priority}`) ?? 0),
        0,
      ),
    }))
  const sum = (key: keyof Omit<OsuApiUsageBucket, 'time' | 'priority'>) =>
    formatNumber(buckets.reduce((total, row) => total + row[key], 0))

  return (
    <div className="well p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="font-bold">{title}</h2>
        <p className="text-sm text-ink-3">
          {sum('requests')} requêtes · {sum('rateLimited')} en 429 ·{' '}
          {sum('failed')} en échec
        </p>
      </div>
      <p className="text-xs text-ink-3">
        Range : {formatDuration(bucket)} - Un clic sur le graph affiche les
        requêtes de cette range
      </p>
      <Suspense fallback={<div className="skeleton h-72 w-full" />}>
        <Chart
          type="line"
          height={288}
          series={[
            { name: 'Total', data: line(TYPES.map((t) => t.priority)) },
            ...TYPES.map((type) => ({
              name: type.name,
              data: line([type.priority]),
            })),
          ]}
          options={{
            chart: {
              locales: [fr],
              defaultLocale: 'fr',
              background: 'transparent',
              toolbar: { show: false },
              zoom: { enabled: false },
              events: {
                // The point under the cursor (the shared tooltip's); its
                // index can come as a string.
                click: (_event, _chart, config) => {
                  const x = times[Number(config?.dataPointIndex)]
                  if (x !== undefined) setSelected(x)
                },
              },
            },
            theme: { mode: dark ? 'dark' : 'light' },
            // Total in the text colour, dashed; the types in their colours.
            colors: [
              'var(--color-base-content)',
              ...TYPES.map((type) => (dark ? type.dark : type.light)),
            ],
            stroke: { width: 2, dashArray: [4, ...TYPES.map(() => 0)] },
            legend: { position: 'top', horizontalAlign: 'left' },
            dataLabels: { enabled: false },
            grid: { borderColor: 'var(--color-rule)' },
            xaxis: { type: 'datetime', labels: { datetimeUTC: false } },
            yaxis: {
              labels: { formatter: (value) => formatNumber(value) },
            },
            tooltip: { x: { format: 'dd MMM HH:mm' } },
          }}
        />
      </Suspense>
      {selected !== null && (
        <RequestList
          from={selected}
          to={selected + bucketMs}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  )
}

const timeFormat = new Intl.DateTimeFormat('fr-FR', { timeStyle: 'medium' })
const startFormat = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

// The requests sent during one point of a chart.
function RequestList({
  from,
  to,
  onClose,
}: {
  from: number
  to: number
  onClose: () => void
}) {
  const requests = useQuery({
    queryKey: ['osu-api-requests', from, to],
    queryFn: () =>
      api.osuApiRequests(
        new Date(from).toISOString(),
        new Date(to).toISOString(),
      ),
  })

  return (
    <div className="mt-4 space-y-3 border-t border-rule-2 pt-4">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="font-bold">
          Requêtes du {startFormat.format(from)} à{' '}
          {timeFormat.format(to).slice(0, 5)}
        </h3>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onClose}
        >
          Fermer
        </button>
      </div>
      {requests.isPending ? (
        <div className="skeleton h-40 w-full" />
      ) : requests.error ? (
        <p className="text-error">{requests.error.message}</p>
      ) : requests.data.items.length === 0 ? (
        <p className="text-ink-3">Aucune requête.</p>
      ) : (
        <>
          {requests.data.total > requests.data.items.length && (
            <p className="text-sm text-ink-3">
              Les {formatNumber(requests.data.items.length)} premières sur{' '}
              {formatNumber(requests.data.total)}.
            </p>
          )}
          <div className="max-h-96 overflow-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>Heure</th>
                  <th>Type</th>
                  <th>Requête</th>
                  <th className="text-right">Statut</th>
                </tr>
              </thead>
              <tbody>
                {requests.data.items.map((request) => (
                  <tr key={request.id}>
                    <td className="tabular-nums">
                      {timeFormat.format(new Date(request.at))}
                    </td>
                    <td className="whitespace-nowrap">
                      {TYPES.find((type) => type.priority === request.priority)
                        ?.name ?? request.priority}
                    </td>
                    <td className="font-mono text-xs break-all">
                      {request.method} {decodeURI(request.path)}
                    </td>
                    <td
                      className={cn(
                        'text-right tabular-nums',
                        (request.status === 0 || request.status >= 400) &&
                          'text-error',
                      )}
                    >
                      {request.status || 'réseau'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
