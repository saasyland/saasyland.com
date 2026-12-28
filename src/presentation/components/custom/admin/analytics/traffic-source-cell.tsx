import type { JSX } from "react"

interface TrafficSourceCellProps {
  readonly fallback: string
  readonly value: string
}

export const TrafficSourceCell = ({ fallback, value }: TrafficSourceCellProps): JSX.Element => {
  if (value.length === 0) {
    return <span className="text-sm text-muted-foreground">{fallback}</span>
  }

  return <span className="truncate text-sm text-foreground">{value}</span>
}
