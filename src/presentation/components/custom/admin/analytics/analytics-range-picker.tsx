import type { JSX } from "react"

import { useNavigate } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import type { TimeRange } from "~/src/modules/_core/utils/time-series"

import { ANALYTICS_RANGES } from "~/src/data/admin-analytics"

import { ToggleGroup, ToggleGroupItem } from "~/src/presentation/components/shadcn/toggle-group"

import { ROUTES } from "~/src/routes"

export const AnalyticsRangePicker = ({ range }: { readonly range: TimeRange }): JSX.Element => {
  const t = useTranslations("pages.admin.analytics.range")
  const navigate = useNavigate()

  return (
    <ToggleGroup
      aria-label={t("label")}
      disallowEmptySelection
      onSelectionChange={(keys) => {
        for (const option of ANALYTICS_RANGES) {
          if (keys.has(option)) {
            void navigate({ replace: true, resetScroll: false, search: { range: option }, to: ROUTES.ADMIN.ANALYTICS })
          }
        }
      }}
      selectedKeys={[range]}
      selectionMode="single"
      size="sm"
      spacing={0}
      variant="outline"
    >
      {ANALYTICS_RANGES.map((option) => (
        <ToggleGroupItem id={option} key={option}>
          {t(option)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
