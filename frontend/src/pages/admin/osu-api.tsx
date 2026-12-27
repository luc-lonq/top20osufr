import { useQuery } from '@tanstack/react-query'
import fr from 'apexcharts/dist/locales/fr.json'
import { useTheme } from 'next-themes'
import { lazy, Suspense, useState } from 'react'
import { api, type OsuPriority } from '@/lib/api'
import { formatDuration, formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

const Chart = lazy(() => import('react-apexcharts'))

const MINUTE = 60_000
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

export function OsuApiAdmin() {
  return (
    <div className="space-y-4">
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
  const [selected, setSelected] = useState<number | null>(null)
  const bucketMs = bucket * MINUTE
  const points = minutes / bucket
  const usage = useQuery({
    queryKey: ['osu-api-usage', minutes, bucket],
    queryFn: async () => {
      const start =
        Math.floor(Date.now() / bucketMs) * bucketMs - (points - 1) * bucketMs
      const buckets = await api.osuApiUsage(
        new Date(start).toISOString(),
        bucket,
      )
      return { start, buckets }
    },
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
  const line = (priorities: OsuPriority[]) =>
    times.map((x) => ({
      x,
      y: priorities.reduce(
        (total, priority) => total + (counts.get(`${x} ${priority}`) ?? 0),
        0,
      ),
    }))

  const totals = line(TYPES.map((t) => t.priority))
  const sent = totals.reduce((sum, point) => sum + point.y, 0)
  const active = totals.filter((point) => point.y > 0).reverse()

  return (
    <div className="well p-4">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h2 className="text-lg font-medium">{title}</h2>
          <p className="text-sm text-ink-2">
            {formatNumber(sent)} requête{sent > 1 ? 's' : ''}, un point par{' '}
            {formatDuration(bucket)}. Clique sur un point ou choisis un créneau
            pour voir le détail.
          </p>
        </div>
        <label className="flex flex-col gap-1 text-sm font-bold">
          Créneau détaillé
          <select
            className="select select-sm w-60 bg-paper font-normal"
            value={selected ?? ''}
            onChange={(event) =>
              setSelected(
                event.target.value ? Number(event.target.value) : null,
              )
            }
          >
            <option value="">Aucun</option>
            {active.map((point) => (
              <option key={point.x} value={point.x}>
                {startFormat.format(point.x)} ({formatNumber(point.y)})
              </option>
            ))}
            {selected !== null && !active.some((p) => p.x === selected) && (
              <option value={selected}>{startFormat.format(selected)} (0)</option>
            )}
          </select>
        </label>
      </div>
      <Suspense fallback={<div className="skeleton h-72 w-full" />}>
        <Chart
          type="line"
          height={288}
          series={[
            { name: 'Total', data: totals },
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
              fontFamily: 'var(--font-body)',
              toolbar: { show: false },
              zoom: { enabled: false },
              events: {
                click: (_event, _chart, config) => {
                  const x = times[Number(config?.dataPointIndex)]
                  if (x !== undefined) setSelected(x)
                },
              },
            },
            theme: { mode: dark ? 'dark' : 'light' },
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
        <h3 className="text-base font-medium">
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
        <p className="text-ink-2">Aucune requête.</p>
      ) : (
        <>
          {requests.data.total > requests.data.items.length && (
            <p className="text-sm text-ink-2">
              Les {formatNumber(requests.data.items.length)} premières sur{' '}
              {formatNumber(requests.data.total)}.
            </p>
          )}
          <div
            role="region"
            aria-label="Détail des requêtes"
            tabIndex={0}
            className="max-h-96 overflow-auto"
          >
            <table className="table table-sm">
              <thead>
                <tr className="text-ink-2">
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
