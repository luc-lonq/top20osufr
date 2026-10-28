import { cn } from '@/lib/utils'

// Windows has no flag emojis, so use the SVG flags osu! serves (named after
// the emoji's code points, e.g. 1f1eb-1f1f7 for FR).
export function CountryFlag({
  countryCode,
  className,
}: {
  countryCode: string
  className?: string
}) {
  const codePoints = [...countryCode.toUpperCase()]
    .map((c) => (0x1f1a5 + c.charCodeAt(0)).toString(16))
    .join('-')
  return (
    <img
      src={`https://osu.ppy.sh/assets/images/flags/${codePoints}.svg`}
      alt={countryCode}
      title={countryCode}
      className={cn('inline-block h-[1em] w-auto align-[-0.125em]', className)}
    />
  )
}
