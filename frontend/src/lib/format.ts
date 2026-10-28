const numberFormat = new Intl.NumberFormat('fr-FR')

export function formatNumber(value: number): string {
  return numberFormat.format(Math.round(value))
}

export function formatRank(rank: number | null): string {
  return rank === null ? '—' : `#${numberFormat.format(rank)}`
}

export function formatAccuracy(accuracy: number): string {
  return `${(accuracy * 100).toFixed(2)} %`
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

