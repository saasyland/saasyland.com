import { type JSX, useEffect, useState } from "react"

import { useTranslations } from "use-intl/react"

import { useModifierKey } from "~/src/hooks/use-modifier-key"

import { KEYBOARD_SHORTCUTS } from "~/src/data/navigation"
import { MODIFIER_KEY, SHORTCUT_SCOPES } from "~/src/data/navigation.constants"

import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "~/src/presentation/components/shadcn/dialog"
import { Kbd, KbdGroup } from "~/src/presentation/components/shadcn/kbd"

const HELP_KEY = "?"

const TEXT_FIELDS = "input, select, textarea, [contenteditable]:not([contenteditable='false'])"

const typesText = (target: EventTarget | null): boolean => target instanceof Element && Boolean(target.closest(TEXT_FIELDS))

export const ShortcutKeys = ({ keys }: { readonly keys: readonly string[] }): JSX.Element => {
  const modifier = useModifierKey()

  return (
    <KbdGroup>
      {keys.map((key) => (
        <Kbd key={key}>{key === MODIFIER_KEY ? modifier : key}</Kbd>
      ))}
    </KbdGroup>
  )
}

const ShortcutsList = (): JSX.Element => {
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

interface KeyboardShortcutsDialogProps {
  readonly isOpen: boolean
  readonly onOpenChange: (isOpen: boolean) => void
}

export const KeyboardShortcutsDialog = ({ isOpen, onOpenChange }: KeyboardShortcutsDialogProps): JSX.Element => (
  <Dialog className="sm:max-w-md" isOpen={isOpen} onOpenChange={onOpenChange}>
    <ShortcutsList />
  </Dialog>
)

export const KeyboardShortcutsListener = (): JSX.Element => {
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === HELP_KEY && !event.metaKey && !event.ctrlKey && !event.altKey && !typesText(event.target)) {
        event.preventDefault()
        setIsOpen(true)
      }
    }
    document.addEventListener("keydown", handleKeyDown)

    return () => {
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [])

  return <KeyboardShortcutsDialog isOpen={isOpen} onOpenChange={setIsOpen} />
}
