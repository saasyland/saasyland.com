import type { JSX, PropsWithChildren } from "react"

import { linkOptions, useSearch } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { SETTINGS } from "~/src/modules/_core/constants/settings"

import { useSettingsTabs } from "~/src/hooks/auth/use-settings-tabs"
import { useMediaQuery } from "~/src/hooks/browser/use-media-query"

import { Tabs, TabsList } from "~/src/presentation/components/shadcn/tabs"

import { TabsLink } from "~/src/presentation/components/custom/navigation/tabs-link"

import { SETTINGS_LAYOUT_CLASS } from "~/src/presentation/styles/classes/settings"

const WIDE_VIEWPORT = "(min-width: 64rem)"

export const SettingsTabs = ({ children }: PropsWithChildren): JSX.Element => {
  const t = useTranslations("components.custom.settings.sections")
  const tabs = useSettingsTabs()
  const isWide = useMediaQuery(WIDE_VIEWPORT)

  const search = useSearch({ strict: false })

  const selected = tabs.find(({ tab }) => tab === search.tab)?.tab ?? SETTINGS.TAB.PROFILE

  return (
    <Tabs className={SETTINGS_LAYOUT_CLASS} orientation={isWide ? "vertical" : "horizontal"} selectedKey={selected}>
      <TabsList
        className="w-full flex-wrap justify-start gap-x-5 gap-y-2 p-0 group-data-horizontal/tabs:h-auto lg:sticky lg:top-8 lg:flex-col lg:items-stretch lg:gap-0.5 lg:border-l lg:border-border"
        variant="line"
      >
        {tabs.map(({ tab }) => (
          <TabsLink
            className="h-8 flex-none px-0 text-sm lg:h-auto lg:justify-start lg:py-1.5 lg:pr-2 lg:pl-3 lg:text-left lg:whitespace-normal lg:before:absolute lg:before:inset-y-1 lg:before:-left-0.5 lg:before:w-0.5 lg:before:rounded-full lg:after:hidden lg:data-selected:before:bg-primary"
            href={linkOptions({ search: { tab }, to: "." })}
            id={tab}
            key={tab}
          >
            {t(`${tab}.title`)}
          </TabsLink>
        ))}
      </TabsList>
      {children}
    </Tabs>
  )
}
