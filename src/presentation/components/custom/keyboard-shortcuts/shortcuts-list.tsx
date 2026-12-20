import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { KEYBOARD_SHORTCUTS } from "~/src/data/navigation"
import { SHORTCUT_SCOPES } from "~/src/data/navigation.constants"

import { DialogDescription, DialogHeader, DialogTitle } from "~/src/presentation/components/shadcn/dialog"

import { ShortcutKeys } from "~/src/presentation/components/custom/keyboard-shortcuts/shortcut-keys"

export const ShortcutsList = (): JSX.Element => {
  const t = useTranslations()

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("components.custom.keyboard-shortcuts.title")}</DialogTitle>
        <DialogDescription>{t("components.custom.keyboard-shortcuts.description")}</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-5">
        {SHORTCUT_SCOPES.map((scope) => (
          <section aria-labelledby={`shortcuts-${scope}`} className="flex flex-col gap-2" key={scope}>
            <h3 className="text-label text-muted-foreground uppercase" id={`shortcuts-${scope}`}>
              {t(`components.custom.keyboard-shortcuts.scopes.${scope}`)}
            </h3>
            <dl className="flex flex-col divide-y divide-border">
              {KEYBOARD_SHORTCUTS.filter((shortcut) => shortcut.scope === scope).map((shortcut) => (
                <div className="flex items-center justify-between gap-4 py-2" key={shortcut.label}>
                  <dt className="text-body-sm text-foreground">{t(shortcut.label)}</dt>
                  <dd className="shrink-0">
                    <ShortcutKeys keys={shortcut.keys} />
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </>
  )
}
