import { type JSX, useState } from "react"

import { linkOptions } from "@tanstack/react-router"
import { Settings2 } from "lucide-react"
import { Autocomplete, useFilter } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import type { SettingsTab } from "~/src/data/auth"
import { APP_COMMAND_ACTIONS, APP_NAVIGATION } from "~/src/data/navigation"

import { CommandGroup } from "~/src/presentation/components/shadcn/command"

import { LicenseKeyCommand } from "~/src/presentation/components/custom/app/license-key-command"
import {
  CommandPalette,
  PaletteItem,
  PaletteList,
  PaletteSearch,
  usePaletteNavigation,
} from "~/src/presentation/components/custom/command-palette"
import { CourseCommands } from "~/src/presentation/components/custom/courses/course-commands"
import { settingsSections } from "~/src/presentation/components/custom/settings/settings-pending"

import { ROUTES } from "~/src/routes"

const GROUP_CLASS = "p-0 pb-2 last:pb-0"

const settingsTarget = (tab: SettingsTab) => linkOptions({ search: { tab }, to: ROUTES.APP.SETTINGS.INDEX })

const AppPaletteContent = ({ onClose }: { readonly onClose: () => void }): JSX.Element => {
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
          {settingsSections(false).map((tab) => (
            <PaletteItem
              entry={{
                detail: t("navigation.auth.app.settings"),
                icon: Settings2,
                title: t(`components.custom.settings.sections.${tab}.title`),
              }}
              id={`settings:${tab}`}
              key={tab}
              onAction={() => {
                open(settingsTarget(tab))
              }}
              onPreload={() => {
                preload(settingsTarget(tab))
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

export const AppCommandPalette = (): JSX.Element => {
  const t = useTranslations("components.custom.command-palette")

  return (
    <CommandPalette description={t("description")} title={t("app.title")}>
      {(onClose) => <AppPaletteContent onClose={onClose} />}
    </CommandPalette>
  )
}
