import type { JSX } from "react"

import { useFormat } from "~/src/hooks/intl/use-format"

export const AnalyticsCountCell = ({ count }: Readonly<{ count: number }>): JSX.Element => {
  const format = useFormat()

  return <span className="text-sm text-foreground tabular-nums">{format.number(count)}</span>
}
