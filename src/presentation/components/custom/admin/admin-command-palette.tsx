import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { AdminCommandPaletteCommands } from "~/src/presentation/components/custom/admin/admin-command-palette-commands"
import { CommandPalette } from "~/src/presentation/components/custom/command-palette/command-palette"

export const AdminCommandPalette = (): JSX.Element => {
  const t = useTranslations("components.custom.command-palette")

  return (
    <CommandPalette description={t("description")} title={t("admin.title")}>
      <AdminCommandPaletteCommands />
    </CommandPalette>
  )
}
