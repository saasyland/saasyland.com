import { HELP_KEY, PALETTE_KEY } from "~/src/data/navigation.constants"

const TEXT_FIELDS = "input, select, textarea, [contenteditable]:not([contenteditable='false'])"

const typesText = (target: EventTarget | null): boolean => target instanceof Element && Boolean(target.closest(TEXT_FIELDS))

export const isHelpKey = (event: KeyboardEvent): boolean =>
  event.key === HELP_KEY && !event.metaKey && !event.ctrlKey && !event.altKey && !typesText(event.target)

export const isPaletteKey = (event: KeyboardEvent): boolean => event.key.toUpperCase() === PALETTE_KEY && (event.metaKey || event.ctrlKey)
