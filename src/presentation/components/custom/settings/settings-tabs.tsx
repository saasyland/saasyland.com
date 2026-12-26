import type { JSX, PropsWithChildren } from "react"

import { linkOptions } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"

import { useMediaQuery } from "~/src/hooks/use-media-query"
import { useRole } from "~/src/hooks/use-role"

import { SETTINGS_TAB, type SettingsTab } from "~/src/data/auth"

import { settingsSections } from "~/src/lib/account/settings-sections"

import { Tabs, TabsList } from "~/src/presentation/components/shadcn/tabs"

import { TabsLink } from "~/src/presentation/components/custom/navigation/tabs-link"

import { SETTINGS_LAYOUT_CLASS } from "~/src/presentation/styles/classes/settings"

import { ROUTES } from "~/src/routes"

const WIDE_VIEWPORT = "(min-width: 64rem)"

interface SettingsTabsProps extends PropsWithChildren {
  readonly selectedKey: SettingsTab
  readonly to: typeof ROUTES.ADMIN.SETTINGS | typeof ROUTES.APP.SETTINGS.INDEX
}

export const SettingsTabs = ({ children, selectedKey, to }: SettingsTabsProps): JSX.Element => {
  const t = useTranslations("components.custom.settings.sections")
  const role = useRole()
  const canManageBusiness = hasPermission({ permission: { settings: ["manage"] }, role })
  const isWide = useMediaQuery(WIDE_VIEWPORT)

  const sections = settingsSections(to === ROUTES.ADMIN.SETTINGS && canManageBusiness)
  const selected = sections.includes(selectedKey) ? selectedKey : SETTINGS_TAB.PROFILE

  return (
    <Tabs className={SETTINGS_LAYOUT_CLASS} orientation={isWide ? "vertical" : "horizontal"} selectedKey={selected}>
      <TabsList
        className="w-full flex-wrap justify-start gap-x-5 gap-y-2 p-0 group-data-horizontal/tabs:h-auto lg:sticky lg:top-8 lg:flex-col lg:items-stretch lg:gap-0.5 lg:border-l lg:border-border"
        variant="line"
      >
        {sections.map((section) => (
          <TabsLink
            className="h-8 flex-none px-0 text-sm lg:h-auto lg:justify-start lg:py-1.5 lg:pr-2 lg:pl-3 lg:text-left lg:whitespace-normal lg:before:absolute lg:before:inset-y-1 lg:before:-left-0.5 lg:before:w-0.5 lg:before:rounded-full lg:after:hidden lg:data-selected:before:bg-primary"
            href={linkOptions({ search: { tab: section }, to })}
            id={section}
            key={section}
          >
            {t(`${section}.title`)}
          </TabsLink>
        ))}
      </TabsList>
      {children}
    </Tabs>
  )
}
