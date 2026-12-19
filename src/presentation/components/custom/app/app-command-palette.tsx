import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { AppCommandPaletteCommands } from "~/src/presentation/components/custom/app/app-command-palette-commands"
import { CommandPalette } from "~/src/presentation/components/custom/command-palette"

export const AppCommandPalette = (): JSX.Element => {
  const t = useTranslations("components.custom.command-palette")

  return (
    <CommandPalette description={t("description")} title={t("app.title")}>
      {(onClose) => <AppCommandPaletteCommands onClose={onClose} />}
    </CommandPalette>
  )
}
