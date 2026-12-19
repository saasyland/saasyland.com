import { type JSX, type ReactNode, useEffect, useState } from "react"

import { linkOptions } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { BUSINESS_PROFILE_PERMISSION } from "~/src/modules/business-profile/business-profile.constants"

import { usePermits } from "~/src/hooks/use-permissions"

import { SETTINGS_TAB, type SettingsTab } from "~/src/data/auth"

import { Tabs, TabsList } from "~/src/presentation/components/shadcn/tabs"

import { SETTINGS_LAYOUT_CLASS, settingsSections } from "~/src/presentation/components/custom/settings/settings-pending"
import { TabsLink } from "~/src/presentation/components/custom/tabs-link"

import { ROUTES } from "~/src/routes"

const WIDE_VIEWPORT = "(min-width: 64rem)"

const TRIGGER_CLASS =
  "h-8 flex-none px-0 text-sm lg:h-auto lg:justify-start lg:py-1.5 lg:pr-2 lg:pl-3 lg:text-left lg:whitespace-normal lg:before:absolute lg:before:inset-y-1 lg:before:-left-0.5 lg:before:w-0.5 lg:before:rounded-full lg:after:hidden lg:data-selected:before:bg-primary"

const useWideViewport = (): boolean => {
  const [isWide, setIsWide] = useState(false)

  useEffect(() => {
    const query = globalThis.matchMedia(WIDE_VIEWPORT)

    const syncWithViewport = (): void => {
      setIsWide(query.matches)
    }

    query.addEventListener("change", syncWithViewport)
    syncWithViewport()

    return () => {
      query.removeEventListener("change", syncWithViewport)
    }
  }, [])

  return isWide
}

interface SettingsTabsProps {
  readonly children: ReactNode
  readonly selectedKey: SettingsTab
  readonly to: typeof ROUTES.ADMIN.SETTINGS | typeof ROUTES.APP.SETTINGS.INDEX
}

export const SettingsTabs = ({ children, selectedKey, to }: SettingsTabsProps): JSX.Element => {
  const t = useTranslations("components.custom.settings.sections")
  const permits = usePermits()
  const isWide = useWideViewport()

  const sections = settingsSections(to === ROUTES.ADMIN.SETTINGS && permits(BUSINESS_PROFILE_PERMISSION))
  const selected = sections.includes(selectedKey) ? selectedKey : SETTINGS_TAB.PROFILE

  return (
    <Tabs className={SETTINGS_LAYOUT_CLASS} orientation={isWide ? "vertical" : "horizontal"} selectedKey={selected}>
      <TabsList
        className="w-full flex-wrap justify-start gap-x-5 gap-y-2 p-0 group-data-horizontal/tabs:h-auto lg:sticky lg:top-8 lg:flex-col lg:items-stretch lg:gap-0.5 lg:border-l lg:border-border"
        variant="line"
      >
        {sections.map((section) => (
          <TabsLink className={TRIGGER_CLASS} href={linkOptions({ search: { tab: section }, to })} id={section} key={section}>
            {t(`${section}.title`)}
          </TabsLink>
        ))}
      </TabsList>
      {children}
    </Tabs>
  )
}
