const numberFormat = new Intl.NumberFormat('fr-FR')

// Chivo has no narrow no-break space (U+202F), the fr-FR group separator:
// use a regular no-break space so thousands stay apart.
export function formatNumber(value: number): string {
  return numberFormat.format(Math.round(value)).replace(/\u202f/g, '\u00a0')
}

export function formatRank(rank: number | null): string {
  return rank === null ? 'n/a' : `#${formatNumber(rank)}`
}

export function formatAccuracy(accuracy: number): string {
  return `${(accuracy * 100).toFixed(2)} %`
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', {
    // French time, like the dates the admins set.
    timeZone: 'Europe/Paris',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function formatDuration(minutes: number): string {
  return [
    [Math.floor(minutes / 1440), 'j'],
    [Math.floor((minutes % 1440) / 60), 'h'],
    [minutes % 60, 'min'],
  ]
    .filter(([value]) => value !== 0)
    .map(([value, unit]) => `${value}${unit}`)
    .join(' ')
}

// "1er", "2e", "20e".
export function formatPlace(place: number): string {
  return place === 1 ? '1er' : `${place}e`
}

// A final place, shared when it is a range: "1er", "13e-16e".
export function formatPlacement([from, to]: [number, number]): string {
  return from === to ? formatPlace(from) : `${from}e-${to}e`
}

const regionNames = new Intl.DisplayNames(['fr'], { type: 'region' })

// Where a player outside mainland France plays from, in French
// ("Réunion", "Guadeloupe", "Belgique"...); null for France.
export function territoryName(countryCode: string): string | null {
  const code = countryCode.toUpperCase()
  if (code === 'FR') {
    return null
  }
  // Without the article: "(Réunion)", not "(La Réunion)".
  return (regionNames.of(code) ?? code).replace(/^(La |Le |Les |L’|L')/, '')
}
