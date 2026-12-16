import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useFormatter, useTranslations } from "use-intl/react"

import { ANALYTICS_STATUS } from "~/src/integrations/cloudflare/analytics-engine.constants"

import type { TimeRange } from "~/src/modules/_core/constants/time-series"
import { salesFunnelQuery } from "~/src/modules/order/use-cases/get-sales-funnel"

import { FUNNEL_STEPS } from "~/src/data/admin-analytics"

import { trafficQuery } from "~/src/lib/analytics"

import { Card } from "~/src/presentation/components/shadcn/card"
import { Progress, ProgressLabel, ProgressValue } from "~/src/presentation/components/shadcn/progress"

type FunnelStep = (typeof FUNNEL_STEPS)[number]

interface FunnelRow {
  readonly previous: number | undefined
  readonly step: FunnelStep
  readonly value: number | undefined
}

const LAST_INDEX = -1

const funnelRows = (values: Partial<Record<FunnelStep, number>>): FunnelRow[] =>
  FUNNEL_STEPS.map((step, index) => ({
    previous: FUNNEL_STEPS.slice(0, index)
      .map((earlier) => values[earlier])
      .at(LAST_INDEX),
    step,
    value: values[step],
  }))

const FunnelStepRow = ({ largest, row: { previous, step, value } }: { readonly largest: number; readonly row: FunnelRow }): JSX.Element => {
  const t = useTranslations("pages.admin.analytics.funnel")
  const format = useFormatter()

  if (value === undefined) {
    return (
      <li className="flex items-center justify-between gap-3 text-sm">
        <span className="font-medium text-foreground">{t(`steps.${step}`)}</span>
        <span className="text-muted-foreground">{t("notCounted")}</span>
      </li>
    )
  }

  return (
    <li className="flex flex-col gap-1.5">
      <Progress maxValue={largest} value={value} valueLabel={format.number(value)}>
        <ProgressLabel>{t(`steps.${step}`)}</ProgressLabel>
        <ProgressValue className="text-foreground" />
      </Progress>
      {previous !== undefined && previous > 0 && (
        <p className="text-spec text-muted-foreground">
          {t("ofPrevious", { rate: format.number(value / previous, { style: "percent" }) })}
        </p>
      )}
    </li>
  )
}

export const SalesFunnel = ({ range }: { readonly range: TimeRange }): JSX.Element => {
  const t = useTranslations("pages.admin.analytics.funnel")
  const traffic = useSuspenseQuery(trafficQuery({ range })).data
  const sales = useSuspenseQuery(salesFunnelQuery({ range })).data
  const counted = traffic.status === ANALYTICS_STATUS.READY ? traffic.totals : {}
  const rows = funnelRows({ ...counted, ...sales })
  const largest = Math.max(1, ...rows.map(({ value }) => value ?? 0))

  return (
    <Card className="flex flex-col gap-5 p-5">
      <div className="max-w-2xl">
        <h2 className="text-title text-foreground">{t("title")}</h2>
        <p className="mt-1 text-body-sm text-muted-foreground">{t("description")}</p>
      </div>
      <ol className="flex flex-col gap-4">
        {rows.map((row) => (
          <FunnelStepRow key={row.step} largest={largest} row={row} />
        ))}
      </ol>
    </Card>
  )
}
