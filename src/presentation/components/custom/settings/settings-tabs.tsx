import { type JSX, type ReactNode, useSyncExternalStore } from "react"

import { useTranslations } from "use-intl/react"

import { usePermits } from "~/src/hooks/use-permissions"

import { SETTINGS_LAYOUT_CLASS, SETTINGS_TAB, type SettingsTab } from "~/src/data/auth"

import { Tabs, TabsLink, TabsList } from "~/src/presentation/components/shadcn/tabs"

import { BUSINESS_PROFILE_PERMISSION } from "~/src/presentation/components/custom/admin/business-profile-pending"
import { settingsSections } from "~/src/presentation/components/custom/settings/settings-pending"

import { ROUTES } from "~/src/routes"

const WIDE_VIEWPORT = "(min-width: 64rem)"

const TRIGGER_CLASS =
  "flex-none px-0 text-sm lg:h-auto lg:justify-start lg:py-1.5 lg:pr-2 lg:pl-3 lg:text-left lg:whitespace-normal lg:before:absolute lg:before:inset-y-1 lg:before:-left-0.5 lg:before:w-0.5 lg:before:rounded-full lg:after:hidden lg:data-selected:before:bg-primary"

const subscribeToViewport = (onChange: () => void): (() => void) => {
  const query = globalThis.matchMedia(WIDE_VIEWPORT)
  query.addEventListener("change", onChange)

  return () => {
    query.removeEventListener("change", onChange)
  }
}

const isWideViewport = (): boolean => globalThis.matchMedia(WIDE_VIEWPORT).matches

const isWideOnServer = (): boolean => false

interface SettingsTabsProps {
  readonly children: ReactNode
  readonly selectedKey: SettingsTab
  readonly to: typeof ROUTES.ADMIN.SETTINGS | typeof ROUTES.APP.SETTINGS.INDEX
}

export const SettingsTabs = ({ children, selectedKey, to }: SettingsTabsProps): JSX.Element => {
  const t = useTranslations("components.custom.settings.sections")
  const permits = usePermits()
  const isWide = useSyncExternalStore(subscribeToViewport, isWideViewport, isWideOnServer)

  const sections = settingsSections(to === ROUTES.ADMIN.SETTINGS && permits(BUSINESS_PROFILE_PERMISSION))
  const selected = sections.includes(selectedKey) ? selectedKey : SETTINGS_TAB.PROFILE

  return (
    <Tabs className={SETTINGS_LAYOUT_CLASS} orientation={isWide ? "vertical" : "horizontal"} selectedKey={selected}>
      <TabsList
        className="no-scrollbar w-full justify-start gap-6 overflow-x-auto lg:sticky lg:top-8 lg:flex-col lg:items-stretch lg:gap-0.5 lg:overflow-visible lg:border-l lg:border-border lg:p-0 lg:group-data-horizontal/tabs:h-auto"
        variant="line"
      >
        {sections.map((section) => (
          <TabsLink
            className={TRIGGER_CLASS}
            href={section === SETTINGS_TAB.PROFILE ? to : `${to}?tab=${section}`}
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
