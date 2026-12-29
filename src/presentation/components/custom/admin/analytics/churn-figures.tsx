import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ANALYTICS } from "~/src/modules/_core/constants/analytics"
import { churnQuery } from "~/src/modules/order/use-cases/get-churn"

import { useFormat } from "~/src/hooks/intl/use-format"

import { Card } from "~/src/presentation/components/shadcn/card"

import { ChurnFigure } from "~/src/presentation/components/custom/admin/analytics/churn-figure"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.ADMIN.ANALYTICS)

export const ChurnFigures = (): JSX.Element => {
  const t = useTranslations("pages.admin.analytics.churn")
  const format = useFormat()
  const range = route.useSearch({ select: (search) => search.range })
  const { activeAtStart, cancelling, churned, orders, refunded } = useSuspenseQuery(churnQuery({ range })).data
  const rate = ({ part, whole }: { readonly part: number; readonly whole: number }): string =>
    whole === 0 ? t("noBase") : format.number(part / whole, I18N.FORMATS.number.percent)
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
        {ANALYTICS.CHURN_FIGURES.map((figure) => (
          <ChurnFigure detail={figures[figure].detail} key={figure} label={t(figure)} value={figures[figure].value} />
        ))}
      </dl>
    </Card>
  )
}
