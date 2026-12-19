import type { JSX } from "react"

import { settingsSections } from "~/src/lib/settings-sections"

import { Card, CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { SettingsRowTitlePending } from "~/src/presentation/components/custom/settings/settings-row-title-pending"

export const SETTINGS_LAYOUT_CLASS = "grid w-full gap-6 lg:grid-cols-[13rem_minmax(0,48rem)] lg:items-start lg:gap-10"

const ROW_PENDING_CLASS =
  "flex flex-col gap-3 px-(--card-spacing) py-4 @md/field-group:flex-row @md/field-group:items-start @md/field-group:gap-8"

const CONTROL_PENDING_CLASS = "flex flex-col items-end gap-3 @md/field-group:shrink-0 @md/field-group:basis-64"

export const SettingsSectionsPending = ({ hasBusiness }: { readonly hasBusiness: boolean }): JSX.Element => (
  <div className={SETTINGS_LAYOUT_CLASS}>
    <div className="no-scrollbar flex h-8 w-full items-center gap-6 overflow-x-auto p-[3px] lg:h-auto lg:flex-col lg:items-stretch lg:gap-0.5 lg:border-l lg:border-border lg:p-0">
      {settingsSections(hasBusiness).map((section) => (
        <div className="shrink-0 lg:py-1.5 lg:pl-3" key={section}>
          <Skeleton className="h-lh w-18 scale-y-70 text-sm lg:w-28" />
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
)
