import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useFormatter, useTranslations } from "use-intl/react"

import type { TimeRange } from "~/src/modules/_core/constants/time-series"
import { churnQuery } from "~/src/modules/order/use-cases/get-churn"

import { CHURN_FIGURES } from "~/src/data/admin-analytics"

import { Card } from "~/src/presentation/components/shadcn/card"

interface ChurnFigureProps {
  readonly detail: string
  readonly label: string
  readonly value: string
}

const ChurnFigure = ({ detail, label, value }: ChurnFigureProps): JSX.Element => (
  <div>
    <dt className="text-label text-muted-foreground uppercase">{label}</dt>
    <dd className="mt-1 flex flex-col gap-1">
      <span className="text-headline-support text-foreground tabular-nums">{value}</span>
      <span className="text-spec text-muted-foreground">{detail}</span>
    </dd>
  </div>
)

export const ChurnFigures = ({ range }: { readonly range: TimeRange }): JSX.Element => {
  const t = useTranslations("pages.admin.analytics.churn")
  const format = useFormatter()
  const { activeAtStart, cancelling, churned, orders, refunded } = useSuspenseQuery(churnQuery({ range })).data
  const rate = ({ part, whole }: { readonly part: number; readonly whole: number }): string =>
    whole === 0 ? t("noBase") : format.number(part / whole, { style: "percent" })
  const figures = {
    cancelling: { detail: t("cancellingDetail"), value: format.number(cancelling) },
    refunds: { detail: t("refundsDetail", { orders, refunded }), value: rate({ part: refunded, whole: orders }) },
    subscriptions: {
      detail: t("subscriptionsDetail", { active: activeAtStart, churned }),
      value: rate({ part: churned, whole: activeAtStart }),
    },
  }

  return (
    <Card className="flex flex-col gap-5 p-5">
      <div className="max-w-2xl">
        <h2 className="text-title text-foreground">{t("title")}</h2>
        <p className="mt-1 text-body-sm text-muted-foreground">{t("description")}</p>
      </div>
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {CHURN_FIGURES.map((figure) => (
          <ChurnFigure detail={figures[figure].detail} key={figure} label={t(figure)} value={figures[figure].value} />
        ))}
      </dl>
    </Card>
  )
}
