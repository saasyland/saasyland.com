import { ADMIN_NAVIGATION } from "../../../../src/modules/_core/constants/admin-navigation"

import { MailQuestion, Package, UsersRound } from "lucide-react"
import { useFormatter, useTranslations } from "use-intl/react"

import { Button } from "./button"
import { PageTitle } from "./page-title"
import { RevenueCard } from "./payments/revenue-card"

const STATS = [
  { icon: UsersRound, label: "dashboard.auth.registeredUsers", value: 2841 },
  { icon: Package, label: "dashboard.products.totalProducts", value: 4 },
  { icon: MailQuestion, label: "dashboard.auth.pendingVerification", value: 12 },
] as const

export function DashboardScene() {
  const t = useTranslations()
  const format = useFormatter()

  return (
    <div className="flex flex-col gap-8">
      <PageTitle title={t("pages.admin.dashboard.metadata.title")}>
        <div className="flex gap-2">
          {ADMIN_NAVIGATION.DASHBOARD_ACTIONS.map(({ icon: Icon, label }) => (
            <Button key={label} variant="outline">
              <Icon />
              {t(label)}
            </Button>
          ))}
        </div>
      </PageTitle>

      <div className="grid grid-cols-3 gap-px overflow-hidden rounded-card border bg-border">
        {STATS.map(({ icon: Icon, label, value }) => (
          <div className="flex flex-col gap-4 bg-card p-5" key={label}>
            <div className="flex items-start justify-between">
              <span className="text-body-sm text-muted-foreground">{t(label)}</span>
              <span className="flex size-8 items-center justify-center rounded-md border bg-background text-muted-foreground">
                <Icon className="size-4" />
              </span>
            </div>
            <span className="text-figure tabular-nums">{format.number(value)}</span>
          </div>
        ))}
      </div>

      <RevenueCard />
    </div>
  )
}
