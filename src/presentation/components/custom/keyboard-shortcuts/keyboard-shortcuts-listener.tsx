import { type JSX, useState } from "react"

import { useKeyboardShortcut } from "~/src/hooks/browser/use-keyboard-shortcut"

import { isHelpKey } from "~/src/lib/navigation/keyboard-shortcuts"

import { KeyboardShortcutsDialog } from "~/src/presentation/components/custom/keyboard-shortcuts/keyboard-shortcuts-dialog"

export const KeyboardShortcutsListener = (): JSX.Element => {
  const [isOpen, setIsOpen] = useState(false)

  useKeyboardShortcut({
    isShortcut: isHelpKey,

    onPress: () => {
      setIsOpen(true)
    },
  })

  return <KeyboardShortcutsDialog isOpen={isOpen} onOpenChange={setIsOpen} />
}
