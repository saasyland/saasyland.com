import type { JSX } from "react"

import { linkOptions } from "@tanstack/react-router"
import { Settings2 } from "lucide-react"
import { Autocomplete, useFilter } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { APP_NAVIGATION } from "~/src/modules/_core/constants/app-navigation"

import { settingsSections } from "~/src/lib/account/settings-sections"

import { LicenseKeyCommand } from "~/src/presentation/components/custom/app/license/license-key-command"
import { PaletteEmpty } from "~/src/presentation/components/custom/command-palette/palette-empty"
import { PaletteGroup } from "~/src/presentation/components/custom/command-palette/palette-group"
import { PaletteLink } from "~/src/presentation/components/custom/command-palette/palette-link"
import { PaletteList } from "~/src/presentation/components/custom/command-palette/palette-list"
import { PaletteSearch } from "~/src/presentation/components/custom/command-palette/palette-search"
import { CourseCommands } from "~/src/presentation/components/custom/courses/course-commands"

import { ROUTES } from "~/src/routes"

export const AppCommandPaletteCommands = (): JSX.Element => {
  const t = useTranslations()

  const { contains } = useFilter({ sensitivity: "base" })

  return (
    <Autocomplete filter={contains}>
      <PaletteSearch label={t("components.custom.command-palette.app.placeholder")} />
      <PaletteList
        aria-label={t("components.custom.command-palette.app.title")}
        renderEmptyState={() => <PaletteEmpty hint={t("components.custom.command-palette.app.emptyHint")} />}
      >
        <PaletteGroup heading={t("components.custom.command-palette.groups.pages")} id="pages">
          {APP_NAVIGATION.PAGES.map((page) => (
            <PaletteLink
              entry={{ detail: "", icon: page.icon, title: t(page.label) }}
              id={`page:${page.to}`}
              key={page.to}
              link={{ href: page.to }}
            />
          ))}
        </PaletteGroup>
        <CourseCommands />
        <PaletteGroup heading={t("components.custom.command-palette.groups.settings")} id="settings">
          {settingsSections(false).map((tab) => (
            <PaletteLink
              entry={{
                detail: t("navigation.auth.app.settings"),
                icon: Settings2,
                title: t(`components.custom.settings.sections.${tab}.title`),
              }}
              id={`settings:${tab}`}
              key={tab}
              link={linkOptions({ search: { tab }, to: ROUTES.APP.SETTINGS.INDEX })}
            />
          ))}
        </PaletteGroup>
        <PaletteGroup heading={t("components.custom.command-palette.groups.actions")} id="actions">
          <LicenseKeyCommand />
          {APP_NAVIGATION.COMMAND_ACTIONS.map((action) => (
            <PaletteLink
              entry={{ detail: "", icon: action.icon, title: t(action.label) }}
              id={`action:${action.to}`}
              key={action.to}
              link={{ href: action.to }}
            />
          ))}
        </PaletteGroup>
      </PaletteList>
    </Autocomplete>
  )
}
