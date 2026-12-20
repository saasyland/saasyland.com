import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { KEYBOARD_SHORTCUTS } from "~/src/data/navigation"
import { SHORTCUT_SCOPE } from "~/src/data/navigation.constants"

import { ShortcutKeys } from "~/src/presentation/components/custom/keyboard-shortcuts/shortcut-keys"

export const PaletteFooter = (): JSX.Element => {
  const t = useTranslations()

  return (
    <div
      aria-hidden
      className="flex items-center gap-4 border-t border-border bg-muted/40 px-4 py-2.5 text-spec text-muted-foreground max-sm:hidden"
    >
      {KEYBOARD_SHORTCUTS.filter(({ scope }) => scope === SHORTCUT_SCOPE.PALETTE).map((shortcut) => (
        <span className="flex items-center gap-1.5" key={shortcut.label}>
          <ShortcutKeys keys={shortcut.keys} />
          {t(shortcut.label)}
        </span>
      ))}
    </div>
  )
}
