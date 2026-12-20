import { interpolate, useCurrentFrame } from "remotion"

import { cn } from "../../lib/cn"
import { CLAMP, EASE, FPS } from "../../timing"

const COUNT_DURATION = 1 * FPS
const LABEL_WIDTH = 10

interface CoverageRowProps {
  readonly from: number
  readonly label: string
}

export function CoverageRow({ from, label }: CoverageRowProps) {
  const frame = useCurrentFrame()
  const value = Math.round(interpolate(frame, [from, from + COUNT_DURATION], [0, 100], { easing: EASE.OUT, ...CLAMP }))
  const isSettled = frame >= from + COUNT_DURATION

  return (
    <div className={cn("flex h-10 items-center gap-4 text-muted-foreground", { "text-foreground": isSettled })}>
      <span className={cn("text-ring opacity-0", { "opacity-100": isSettled })}>✓</span>
      <span className="whitespace-pre">{label.padEnd(LABEL_WIDTH, " ")}</span>
      <span className={cn("tabular-nums opacity-0", { "opacity-100": frame >= from })}>{value}</span>
    </div>
  )
}
