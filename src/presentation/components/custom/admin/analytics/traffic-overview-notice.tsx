import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { ANALYTICS_STATUS } from "~/src/integrations/cloudflare/analytics-engine.constants"

import { docsPageLink } from "~/src/lib/docs-link"

import { EmptyPanel } from "~/src/presentation/components/custom/admin/dashboard/empty-panel"
import { RouterLink } from "~/src/presentation/components/custom/router-link"

import { ROUTES } from "~/src/routes"

interface TrafficOverviewNoticeProps {
  readonly status: typeof ANALYTICS_STATUS.UNAVAILABLE | typeof ANALYTICS_STATUS.UNCONFIGURED
}

export const TrafficOverviewNotice = ({ status }: TrafficOverviewNoticeProps): JSX.Element => {
  const t = useTranslations("pages.admin.analytics.traffic")

  return (
    <div className="flex flex-col gap-2">
      <EmptyPanel>{t(status)}</EmptyPanel>
      {status === ANALYTICS_STATUS.UNCONFIGURED && (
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
