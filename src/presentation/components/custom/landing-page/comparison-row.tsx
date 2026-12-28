import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LANDING } from "~/src/modules/_core/constants/landing"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { useFormat } from "~/src/hooks/intl/use-format"

import { HighlightItem } from "~/src/presentation/components/custom/highlight/highlight-item"
import { PRICE_TAGS } from "~/src/presentation/components/custom/pricing/price-tags"

export const ComparisonRow = ({ dimension }: { readonly dimension: (typeof LANDING.COMPARISON_DIMENSIONS)[number] }): JSX.Element => {
  const t = useTranslations("pages.landing.compare")
  const format = useFormat()

  return (
    <HighlightItem
      className="grid gap-y-2 px-4 py-5 md:grid-cols-[1.1fr_1fr_1fr] md:items-baseline md:gap-x-0 md:py-0 md:pr-0"
      id={dimension}
    >
      <dt className="text-body-sm font-medium text-foreground md:py-4 md:pr-6">{t(`dimensions.${dimension}.label`)}</dt>
      <dd className="text-body-sm text-pretty text-muted-foreground md:py-4 md:pr-6">
        <span className="mr-1 text-label text-muted-foreground uppercase md:hidden">{t("columns.market")}</span>{" "}
        {t(`dimensions.${dimension}.market`)}
      </dd>
      <dd className="text-body-sm text-pretty text-foreground md:px-5 md:py-4">
        <span className="mr-1 text-label text-muted-foreground uppercase md:hidden">{t("columns.saasyland")}</span>{" "}
        {t.rich(`dimensions.${dimension}.ours`, {
          ...PRICE_TAGS,
          ...REPOSITORY_FACTS,
          authCost: format.currency({ amount: LANDING.AUTH_COST_PER_USER, format: I18N.FORMATS.number.price }),
        })}
      </dd>
    </HighlightItem>
  )
}
