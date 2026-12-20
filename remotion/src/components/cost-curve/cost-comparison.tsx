import { AbsoluteFill, Interactive, useCurrentFrame } from "remotion"
import { useFormatter, useTranslations } from "use-intl/react"

import { progressAt } from "../../lib/cost-curve"
import { CostChart } from "./cost-chart"

const PEAK_USERS = 50_000

interface CostComparisonProps {
  readonly authCost: string
}

export function CostComparison({ authCost }: CostComparisonProps) {
  const t = useTranslations("landing-videos.cost-curve")
  const format = useFormatter()
  const frame = useCurrentFrame()

  return (
    <>
      <AbsoluteFill className="p-13" name="Readouts">
        <div className="flex justify-between gap-10">
          <Interactive.Div name="Users">
            <div className="font-mono text-band-label text-muted-foreground uppercase">{t("users")}</div>
            <div className="mt-3.5 text-band-readout tabular-nums">{format.number(Math.round(progressAt(frame) * PEAK_USERS))}</div>
          </Interactive.Div>

          <Interactive.Div className="text-right" name="Bill">
            <div className="font-mono text-band-label text-muted-foreground uppercase">{t("bill")}</div>
            <div className="mt-3.5 text-band-readout text-ring tabular-nums">{authCost}</div>
          </Interactive.Div>
        </div>
      </AbsoluteFill>

      <AbsoluteFill name="Chart">
        <CostChart />
      </AbsoluteFill>

      <AbsoluteFill className="justify-end p-13" name="Legend">
        <div className="flex gap-10 font-mono text-band-note">
          <span className="flex items-center gap-3 text-muted-foreground">
            <span className="h-0.75 w-5.5 bg-chart-2" />
            {t("metered")}
          </span>
          <span className="flex items-center gap-3 text-ring">
            <span className="h-1 w-5.5 bg-ring" />
            {t("owned")}
          </span>
        </div>
      </AbsoluteFill>
    </>
  )
}
