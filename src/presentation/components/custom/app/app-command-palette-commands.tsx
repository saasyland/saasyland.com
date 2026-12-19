import { type JSX, useState } from "react"

import { linkOptions } from "@tanstack/react-router"
import { Settings2 } from "lucide-react"
import { Autocomplete, useFilter } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { APP_COMMAND_ACTIONS, APP_NAVIGATION } from "~/src/data/navigation"

import { settingsSections } from "~/src/lib/settings-sections"

import { CommandGroup } from "~/src/presentation/components/shadcn/command"

import { LicenseKeyCommand } from "~/src/presentation/components/custom/app/license-key-command"
import { PaletteItem, PaletteList, PaletteSearch, usePaletteNavigation } from "~/src/presentation/components/custom/command-palette"
import { CourseCommands } from "~/src/presentation/components/custom/courses/course-commands"

import { ROUTES } from "~/src/routes"

const GROUP_CLASS = "p-0 pb-2 last:pb-0"

const SETTINGS_PAGES = settingsSections(false).map((tab) => ({
  tab,
  target: linkOptions({ search: { tab }, to: ROUTES.APP.SETTINGS.INDEX }),
}))

export const AppCommandPaletteCommands = ({ onClose }: { readonly onClose: () => void }): JSX.Element => {
  const t = useTranslations()
  const [query, setQuery] = useState("")

  const { contains } = useFilter({ sensitivity: "base" })
  const { open, preload } = usePaletteNavigation(onClose)

  return (
    <Autocomplete filter={contains} onInputChange={setQuery}>
      <PaletteSearch label={t("components.custom.command-palette.app.placeholder")} />
      <PaletteList
        emptyHint={t("components.custom.command-palette.app.emptyHint")}
        label={t("components.custom.command-palette.app.title")}
        query={query}
      >
        <CommandGroup className={GROUP_CLASS} heading={t("components.custom.command-palette.groups.pages")} id="pages">
          {APP_NAVIGATION.map((page) => (
            <PaletteItem
              entry={{ detail: "", icon: page.icon, title: t(page.label) }}
              id={`page:${page.to}`}
              key={page.to}
              onAction={() => {
                open({ href: page.to })
              }}
              onPreload={() => {
                preload({ href: page.to })
              }}
            />
          ))}
        </CommandGroup>
        <CourseCommands onClose={onClose} />
        <CommandGroup className={GROUP_CLASS} heading={t("components.custom.command-palette.groups.settings")} id="settings">
          {SETTINGS_PAGES.map(({ tab, target }) => (
            <PaletteItem
              entry={{
                detail: t("navigation.auth.app.settings"),
                icon: Settings2,
                title: t(`components.custom.settings.sections.${tab}.title`),
              }}
              id={`settings:${tab}`}
              key={tab}
              onAction={() => {
                open(target)
              }}
              onPreload={() => {
                preload(target)
              }}
            />
          ))}
        </CommandGroup>
        <CommandGroup className={GROUP_CLASS} heading={t("components.custom.command-palette.groups.actions")} id="actions">
          <LicenseKeyCommand onClose={onClose} />
          {APP_COMMAND_ACTIONS.map((action) => (
            <PaletteItem
              entry={{ detail: "", icon: action.icon, title: t(action.label) }}
              id={`action:${action.to}`}
              key={action.to}
              onAction={() => {
                open({ href: action.to })
              }}
              onPreload={() => {
                preload({ href: action.to })
              }}
            />
          ))}
        </CommandGroup>
      </PaletteList>
    </Autocomplete>
  )
}
