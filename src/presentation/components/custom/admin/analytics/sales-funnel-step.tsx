import type { JSX } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import type { FunnelRow } from "~/src/lib/admin/sales-funnel"

import { Progress, ProgressLabel, ProgressValue } from "~/src/presentation/components/shadcn/progress"

interface SalesFunnelStepProps {
  readonly largest: number
  readonly row: FunnelRow
}

export const SalesFunnelStep = ({ largest, row: { count, step } }: SalesFunnelStepProps): JSX.Element => {
  const t = useTranslations("pages.admin.analytics.funnel")
  const format = useFormatter()

  if (count) {
    return (
      <li className="flex flex-col gap-1.5">
        <Progress maxValue={largest} value={count.value} valueLabel={format.number(count.value)}>
          <ProgressLabel>{t(`steps.${step}`)}</ProgressLabel>
          <ProgressValue className="text-foreground" />
        </Progress>
        {count.previous > 0 && (
          <p className="text-spec text-muted-foreground">
            {t("ofPrevious", { rate: format.number(count.value / count.previous, { style: "percent" }) })}
          </p>
        )}
      </li>
    )
  }

  return (
    <li className="flex items-center justify-between gap-3 text-sm">
      <span className="font-medium text-foreground">{t(`steps.${step}`)}</span>
      <span className="text-muted-foreground">{t("notCounted")}</span>
    </li>
  )
}
