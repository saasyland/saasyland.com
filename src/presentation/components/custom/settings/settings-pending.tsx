import type { JSX } from "react"

import { useSettingsTabs } from "~/src/hooks/auth/use-settings-tabs"

import { Card, CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { PageHeaderPending } from "~/src/presentation/components/custom/page/page-header-pending"
import { SettingsRowTitlePending } from "~/src/presentation/components/custom/settings/settings-row-title-pending"

import { SETTINGS_LAYOUT_CLASS } from "~/src/presentation/styles/classes/settings"

const ROW_PENDING_CLASS =
  "flex flex-col gap-3 px-(--card-spacing) py-4 @md/field-group:flex-row @md/field-group:items-start @md/field-group:gap-8"

const CONTROL_PENDING_CLASS = "flex flex-col items-end gap-3 @md/field-group:shrink-0 @md/field-group:basis-64"

export const SettingsPending = (): JSX.Element => {
  const tabs = useSettingsTabs()

  return (
    <div aria-busy="true" className="flex w-full flex-col gap-8 pb-8">
      <PageHeaderPending />
      <div className={SETTINGS_LAYOUT_CLASS}>
        <div className="flex w-full flex-wrap gap-x-5 gap-y-2 lg:flex-col lg:gap-0.5 lg:border-l lg:border-border">
          {tabs.map(({ tab }) => (
            <div className="flex h-8 shrink-0 items-center lg:h-auto lg:py-1.5 lg:pl-3" key={tab}>
              <Skeleton className="h-lh w-14 scale-y-70 text-sm lg:w-28" />
            </div>
          ))}
        </div>
        <Card className="gap-0 pb-0">
          <CardHeader className="border-b">
            <Skeleton className="h-lh w-24 scale-y-70 text-base leading-snug" />
            <Skeleton className="h-lh w-80 max-w-full scale-y-70 text-sm" />
          </CardHeader>
          <div className="@container/field-group flex w-full flex-col divide-y divide-border">
            <div className={ROW_PENDING_CLASS}>
              <SettingsRowTitlePending />
              <div className={CONTROL_PENDING_CLASS}>
                <Skeleton className="h-8 w-full rounded-md" />
                <Skeleton className="h-7 w-16 rounded-md" />
              </div>
            </div>
            <div className={ROW_PENDING_CLASS}>
              <SettingsRowTitlePending hasBadge />
              <div className={CONTROL_PENDING_CLASS}>
                <Skeleton className="h-lh w-48 max-w-full scale-y-70 text-sm" />
                <Skeleton className="h-7 w-28 rounded-md" />
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
