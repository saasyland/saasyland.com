import { KEYBOARD_SHORTCUTS } from "~/src/modules/_core/constants/keyboard-shortcuts"

const TEXT_FIELDS = "input, select, textarea, [contenteditable]:not([contenteditable='false'])"

const typesText = (target: EventTarget | null): boolean => target instanceof Element && Boolean(target.closest(TEXT_FIELDS))

export const isHelpKey = (event: KeyboardEvent): boolean =>
  event.key === KEYBOARD_SHORTCUTS.KEY.HELP && !event.metaKey && !event.ctrlKey && !event.altKey && !typesText(event.target)

export const isPaletteKey = (event: KeyboardEvent): boolean =>
  event.key.toUpperCase() === KEYBOARD_SHORTCUTS.KEY.PALETTE && (event.metaKey || event.ctrlKey)
