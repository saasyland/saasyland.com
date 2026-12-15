import type { JSX } from "react"

import {
  LicenseOverviewPending,
  LicenseSummaryPending,
  QuickStartPending,
  SupportPerksPending,
} from "~/src/presentation/components/custom/app/license-pending"
import { RecentOrdersPending } from "~/src/presentation/components/custom/billing/billing-pending"
import { ContinueLearningPending } from "~/src/presentation/components/custom/courses/courses-pending"
import { NewsletterCardPending } from "~/src/presentation/components/custom/newsletter-pending"
import { PageHeaderPending } from "~/src/presentation/components/custom/page-header"
import { PreferencesCardPending } from "~/src/presentation/components/custom/preferences-card-pending"
import {
  DeleteAccountCardPending,
  EmailCardPending,
  NameCardPending,
  SettingsTabsPending,
} from "~/src/presentation/components/custom/settings/settings-pending"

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

export const AppSettingsPending = (): JSX.Element => (
  <div aria-busy="true" className="flex w-full flex-col gap-8 pb-8">
    <PageHeaderPending />
    <div className="flex w-full flex-col gap-6">
      <SettingsTabsPending />
      <PreferencesCardPending />
      <NewsletterCardPending />
      <NameCardPending />
      <EmailCardPending />
      <DeleteAccountCardPending />
    </div>
  </div>
)

export const AppDeleteAccountPending = (): JSX.Element => (
  <div aria-busy="true" className="flex w-full flex-col gap-8 pb-8">
    <PageHeaderPending />
    <div className="max-w-2xl">
      <DeleteAccountCardPending />
    </div>
  </div>
)
