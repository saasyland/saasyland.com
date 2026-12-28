import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"

import { docsPageLink } from "~/src/lib/docs/docs-link"

import { EmptyPanel } from "~/src/presentation/components/custom/admin/analytics/empty-panel"
import { RouterLink } from "~/src/presentation/components/custom/navigation/router-link"

import { ROUTES } from "~/src/routes"

interface TrafficOverviewNoticeProps {
  readonly outcome: typeof READ_OUTCOME.UNAVAILABLE | typeof READ_OUTCOME.UNCONFIGURED
}

export const TrafficOverviewNotice = ({ outcome }: TrafficOverviewNoticeProps): JSX.Element => {
  const t = useTranslations("pages.admin.analytics.traffic")

  return (
    <div className="flex flex-col gap-2">
      <EmptyPanel>{t(outcome)}</EmptyPanel>
      {outcome === READ_OUTCOME.UNCONFIGURED && (
        <RouterLink
          className="w-fit rounded-sm text-body-sm text-foreground underline underline-offset-4 outline-none hover:text-muted-foreground data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring data-focus-visible:outline-solid"
          {...docsPageLink(ROUTES.DOCS.FEATURES.ANALYTICS)}
        >
          {t("setUp")}
        </RouterLink>
      )}
    </div>
  )
}
