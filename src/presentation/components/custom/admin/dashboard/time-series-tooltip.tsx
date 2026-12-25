import type { JSX } from "react"

import type { TooltipContentProps, TooltipPayload } from "recharts"

interface TimeSeriesTooltipProps extends Partial<TooltipContentProps<number, string>> {
  readonly formatValue: (value: number) => string
}

const NO_ITEMS: TooltipPayload = []

export const TimeSeriesTooltip = ({
  active = false,
  formatValue,
  label,
  payload = NO_ITEMS,
}: TimeSeriesTooltipProps): JSX.Element | undefined => {
  if (active) {
    return (
      <div className="grid min-w-32 items-start gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-spec shadow-xl">
        <span className="font-medium">{label}</span>
        {payload.map(({ name, value }) => (
          <div className="flex items-center justify-between gap-3" key={name}>
            <span className="text-muted-foreground">{name}</span>
            <span className="font-medium text-foreground tabular-nums">{formatValue(Number(value))}</span>
          </div>
        ))}
      </div>
    )
  }
}
