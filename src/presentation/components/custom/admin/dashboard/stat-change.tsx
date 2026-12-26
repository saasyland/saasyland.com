import type { JSX } from "react"

import { ArrowDownRight, ArrowUpRight } from "lucide-react"
import { useFormatter, useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { PERIOD_DAYS, type Period } from "~/src/modules/_core/constants/time-series"

const CHANGE_FORMAT = { maximumSignificantDigits: 2, signDisplay: "exceptZero", style: "percent" } as const

interface StatChangeProps {
  readonly current: number
  readonly period: Period
  readonly previous: number
}

export const StatChange = ({ current, period, previous }: StatChangeProps): JSX.Element => {
  const t = useTranslations("pages.admin.dashboard.change")
  const format = useFormatter()
  const days = PERIOD_DAYS[period]

  if (previous === 0) {
    return <span className="text-spec text-muted-foreground">{t("none", { days })}</span>
  }

  if (current === previous) {
    return <span className="text-spec text-muted-foreground">{t("flat", { days })}</span>
  }

  const isUp = current > previous
  const Arrow = isUp ? ArrowUpRight : ArrowDownRight

  return (
    <span className="flex flex-wrap items-center gap-x-1.5 text-spec text-muted-foreground">
      <span
        className={cn("inline-flex items-center gap-0.5 font-medium tabular-nums", {
          "text-cyan-800 dark:text-ring": isUp,
          "text-red-700 dark:text-red-300": !isUp,
        })}
      >
        <Arrow aria-hidden className="size-3.5" strokeWidth={2} />
        {format.number((current - previous) / previous, CHANGE_FORMAT)}
      </span>
      {t("previous", { days })}
    </span>
  )
}
