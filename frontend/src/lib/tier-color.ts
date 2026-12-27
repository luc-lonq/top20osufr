export function tierColor(index: number, count: number) {
  return [
    'bg-flag-blue',
    'bg-flag-white ring-1 ring-ink/40 ring-inset',
    'bg-flag-red',
  ][Math.floor((index * 3) / count)]
}
