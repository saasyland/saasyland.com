import type { JSX } from "react"

import { useFormatter } from "use-intl/react"

export const AnalyticsCountCell = ({ count }: Readonly<{ count: number }>): JSX.Element => {
  const format = useFormatter()

  return <span className="text-sm text-foreground tabular-nums">{format.number(count)}</span>
}
