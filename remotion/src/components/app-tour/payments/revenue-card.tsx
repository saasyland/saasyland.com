import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { useFormatter, useTranslations } from "use-intl/react"

import { cn } from "../../../lib/cn"
import { Card } from "../card"

const RANGE_DAYS = [7, 30, 90] as const
const SHOWN_RANGE = RANGE_DAYS[1]

const FIGURES = { net: 48_920, orders: 132, refunded: 1247 } as const

const REVENUE = [
  0.34, 0.41, 0.38, 0.47, 0.44, 0.52, 0.49, 0.58, 0.55, 0.63, 0.6, 0.71, 0.66, 0.74, 0.7, 0.82, 0.76, 0.85, 0.8, 0.88, 0.84, 0.93, 0.89, 1,
] as const

const MONEY = { currency: DEFAULT_CURRENCY.CODE, style: "currency" } as const

export function RevenueCard() {
  const t = useTranslations()
  const format = useFormatter()
  const figures = [
    { label: t("dashboard.payments.revenue.net"), value: format.number(FIGURES.net, MONEY) },
    { label: t("dashboard.payments.revenue.orders"), value: format.number(FIGURES.orders) },
    { label: t("dashboard.payments.revenue.refunded"), value: format.number(FIGURES.refunded, MONEY) },
  ]

  return (
    <Card className="flex flex-col gap-5 p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="max-w-2xl">
          <div className="text-title">{t("dashboard.payments.revenue.title")}</div>
          <div className="mt-1 text-body-sm text-muted-foreground">{t("dashboard.payments.revenue.description")}</div>
        </div>
        <div className="flex shrink-0 overflow-hidden rounded-md border">
          {RANGE_DAYS.map((range) => (
            <span
              className={cn(
                "flex h-7 items-center px-2.5 text-body-sm font-medium whitespace-nowrap text-muted-foreground not-first:border-l",
                { "bg-muted text-foreground": range === SHOWN_RANGE },
              )}
              key={range}
            >
              {t("components.custom.range-picker.span.day", { count: range })}
            </span>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4">
        {figures.map(({ label, value }) => (
          <div key={label}>
            <div className="text-label text-muted-foreground uppercase">{label}</div>
            <div className="mt-1 text-figure tabular-nums">{value}</div>
          </div>
        ))}
      </div>
      <div className="flex h-30 items-end gap-2">
        {REVENUE.map((value) => (
          <div className="grow rounded-[3px] bg-ring/45 last:bg-ring" key={value} style={{ height: `${(value * 100).toFixed(1)}%` }} />
        ))}
      </div>
    </Card>
  )
}
