import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { AdminPaletteContent } from "~/src/presentation/components/custom/admin/admin-palette-content"
import { CommandPalette } from "~/src/presentation/components/custom/command-palette"

export const AdminCommandPalette = (): JSX.Element => {
  const t = useTranslations("components.custom.command-palette")

  return (
    <CommandPalette description={t("description")} title={t("admin.title")}>
      {(onClose) => <AdminPaletteContent onClose={onClose} />}
    </CommandPalette>
  )
}
