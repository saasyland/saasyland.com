import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { TabsList } from "~/src/presentation/components/shadcn/tabs"

import { USER_TABS } from "~/src/presentation/components/custom/admin/admin-users-pending"
import { TabsLink } from "~/src/presentation/components/custom/tabs-link"

export const UserTabs = (): JSX.Element => {
  const t = useTranslations()

  return (
    <TabsList className="no-scrollbar max-w-full justify-start gap-6 overflow-x-auto" variant="line">
      {USER_TABS.map((tab) => (
        <TabsLink className="flex-none px-0 text-sm" href={{ to: tab.to }} id={tab.to} key={tab.to}>
          {t(tab.label)}
        </TabsLink>
      ))}
    </TabsList>
  )
}
