import { LANDING_VIDEOS } from "../../../../src/modules/_core/constants/landing-videos"

import { useCurrentFrame } from "remotion"

import { cn } from "../../lib/cn"
import { COMMITS, RAIL, commitAt, gateAt } from "../../lib/merge-gate"

const { height, width } = LANDING_VIDEOS.SIZES["merge-gate"]

const GATE = { HEIGHT: 112, WIDTH: 132 } as const
const COMMIT_SIZE = 18
const CHECKS = [0, 1, 2, 3] as const
const CHECK = { GAP: 26, HEIGHT: 8, LEFT: RAIL.GATE_X - 47, TOP: RAIL.Y + 16, WIDTH: 22 } as const

export function MergeRail() {
  const frame = useCurrentFrame()
  const { checked, isExamining, isRejecting } = gateAt(frame)

  return (
    <svg aria-hidden className="size-full" viewBox={`0 0 ${width} ${height}`}>
      <line className="stroke-hairline" strokeWidth={2} x1={RAIL.ENTRY_X} x2={RAIL.EXIT_X} y1={RAIL.Y} y2={RAIL.Y} />
      <line className="stroke-ring/45" strokeWidth={2} x1={RAIL.GATE_X + GATE.WIDTH / 2} x2={RAIL.EXIT_X} y1={RAIL.Y} y2={RAIL.Y} />

      <rect
        className={cn("fill-card stroke-hairline-lit", { "stroke-destructive": isRejecting, "stroke-ring": isExamining && !isRejecting })}
        height={GATE.HEIGHT}
        rx={14}
        strokeWidth={2}
        width={GATE.WIDTH}
        x={RAIL.GATE_X - GATE.WIDTH / 2}
        y={RAIL.Y - GATE.HEIGHT / 2}
      />

      {CHECKS.map((check) => {
        const isDone = checked > (check + 1) / CHECKS.length
        const isFailed = isDone && isRejecting && check === CHECKS.length - 1

        return (
          <rect
            className={cn("fill-muted", { "fill-destructive": isFailed, "fill-ring": isDone && !isFailed })}
            height={CHECK.HEIGHT}
            key={check}
            rx={2}
            width={CHECK.WIDTH}
            x={CHECK.LEFT + check * CHECK.GAP}
            y={CHECK.TOP}
          />
        )
      })}

      {COMMITS.map((commit) => {
        const { className, opacity, x } = commitAt({ commit, frame })

        return (
          <rect
            className={className}
            height={COMMIT_SIZE}
            key={commit.sha}
            opacity={opacity}
            rx={4}
            width={COMMIT_SIZE}
            x={x - COMMIT_SIZE / 2}
            y={RAIL.Y - COMMIT_SIZE / 2}
          />
        )
      })}
    </svg>
  )
}
