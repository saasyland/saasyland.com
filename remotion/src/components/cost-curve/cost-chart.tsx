import { LANDING_VIDEOS } from "../../../../src/modules/_core/constants/landing-videos"

import { useCurrentFrame } from "remotion"

import { CHART, chartX, meteredPath, progressAt } from "../../lib/cost-curve"

const { height, width } = LANDING_VIDEOS.SIZES["cost-curve"]

const FILL_ID = "metered-fill"
const OWNED_Y = CHART.BOTTOM - 3

export function CostChart() {
  const progress = progressAt(useCurrentFrame())
  const metered = meteredPath(progress)
  const drawnX = chartX(progress)

  return (
    <svg aria-hidden className="size-full" viewBox={`0 0 ${width} ${height}`}>
      <defs>
        <linearGradient className="text-chart-2" id={FILL_ID} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity={0.38} />
          <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
        </linearGradient>
      </defs>

      <line className="stroke-hairline" strokeWidth={1} x1={CHART.LEFT} x2={CHART.RIGHT} y1={CHART.BOTTOM} y2={CHART.BOTTOM} />

      <path d={`${metered} L${drawnX.toFixed(1)} ${CHART.BOTTOM} L${CHART.LEFT} ${CHART.BOTTOM} Z`} fill={`url(#${FILL_ID})`} />
      <path className="fill-none stroke-chart-2" d={metered} strokeLinecap="round" strokeWidth={3} />

      <line className="stroke-ring" strokeLinecap="round" strokeWidth={4} x1={CHART.LEFT} x2={drawnX} y1={OWNED_Y} y2={OWNED_Y} />
      <circle className="fill-ring stroke-background" cx={drawnX} cy={OWNED_Y} r={7} strokeWidth={4} />
    </svg>
  )
}
