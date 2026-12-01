// Dates in French time (Europe/Paris: UTC+1, UTC+2 in summer), whatever
// the browser's time zone. The vote's dates are set and shown in it.
export const PARIS_TIME_ZONE = 'Europe/Paris'

const partsFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: PARIS_TIME_ZONE,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  hourCycle: 'h23',
})

export interface ParisTime {
  year: number
  // 0 for January, like Date.
  month: number
  day: number
  hour: number
  minute: number
}

// The date and time a moment shows on a clock in France.
export function toParisTime(date: Date): ParisTime {
  const part = (type: string) =>
    Number(partsFormat.formatToParts(date).find((p) => p.type === type)?.value)
  return {
    year: part('year'),
    month: part('month') - 1,
    day: part('day'),
    hour: part('hour'),
    minute: part('minute'),
  }
}

// The moment a French clock shows this date and time.
export function fromParisTime(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
): Date {
  const wanted = Date.UTC(year, month, day, hour, minute)
  // Paris' offset at that moment, measured twice: the first guess can fall
  // on the other side of a summer time change.
  let utc = wanted - offset(new Date(wanted))
  utc = wanted - offset(new Date(utc))
  return new Date(utc)
}

// How far Paris is ahead of UTC at a moment, in ms.
function offset(date: Date): number {
  const p = toParisTime(date)
  return (
    Date.UTC(p.year, p.month, p.day, p.hour, p.minute) -
    Math.floor(date.getTime() / 60_000) * 60_000
  )
}
