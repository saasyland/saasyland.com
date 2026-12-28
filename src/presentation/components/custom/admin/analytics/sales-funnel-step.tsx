import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import type { Analytics } from "~/src/modules/_core/types/analytics"

import { useFormat } from "~/src/hooks/intl/use-format"

import { Progress, ProgressLabel, ProgressValue } from "~/src/presentation/components/shadcn/progress"

interface SalesFunnelStepProps {
  readonly largest: number
  readonly row: Analytics["funnelRow"]
}

export const SalesFunnelStep = ({ largest, row: { count, step } }: SalesFunnelStepProps): JSX.Element => {
  const t = useTranslations("pages.admin.analytics.funnel")
  const format = useFormat()

  if (count) {
    return (
      <li className="flex flex-col gap-1.5">
        <Progress maxValue={largest} value={count.value} valueLabel={format.number(count.value)}>
          <ProgressLabel>{t(`steps.${step}`)}</ProgressLabel>
          <ProgressValue className="text-foreground" />
        </Progress>
        {count.previous > 0 && (
          <p className="text-spec text-muted-foreground">
            {t("ofPrevious", { rate: format.number(count.value / count.previous, I18N.FORMATS.number.percent) })}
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
