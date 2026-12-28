import type { JSX } from "react"

import type { ToOptions } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { TabsList } from "~/src/presentation/components/shadcn/tabs"

import { TabsLink } from "~/src/presentation/components/custom/navigation/tabs-link"

interface PageHeaderTabsProps {
  readonly tabs: readonly { readonly label: string; readonly to: NonNullable<ToOptions["to"]> }[]
}

export const PageHeaderTabs = ({ tabs }: PageHeaderTabsProps): JSX.Element => {
  const t = useTranslations()

  return (
    <TabsList className="min-h-8 flex-wrap justify-start gap-x-6 gap-y-2 group-data-horizontal/tabs:h-auto" variant="line">
      {tabs.map(({ label, to }) => (
        <TabsLink className="h-6.25 flex-none px-0 text-sm" href={{ to }} id={to} key={to}>
          {t(label)}
        </TabsLink>
      ))}
    </TabsList>
  )
}
