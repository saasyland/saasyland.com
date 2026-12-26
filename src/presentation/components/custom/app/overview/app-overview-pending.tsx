import type { JSX } from "react"

import { LicenseOverviewPending } from "~/src/presentation/components/custom/app/license/license-overview-pending"
import { LicenseSummaryPending } from "~/src/presentation/components/custom/app/overview/license-summary-pending"
import { QuickStartPending } from "~/src/presentation/components/custom/app/overview/quick-start-pending"
import { SupportPerksPending } from "~/src/presentation/components/custom/app/overview/support-perks-pending"
import { RecentOrdersPending } from "~/src/presentation/components/custom/billing/recent-orders-pending"
import { ContinueLearningPending } from "~/src/presentation/components/custom/courses/continue-learning-pending"
import { PageHeaderPending } from "~/src/presentation/components/custom/page/page-header-pending"

export const AppOverviewPending = (): JSX.Element => (
  <div aria-busy="true" className="flex w-full flex-col gap-8">
    <PageHeaderPending />
    <LicenseOverviewPending />
    <div className="grid gap-6 lg:grid-cols-3">
      <LicenseSummaryPending />
      <ContinueLearningPending />
      <QuickStartPending />
      <RecentOrdersPending />
      <SupportPerksPending />
    </div>
  </div>
)
