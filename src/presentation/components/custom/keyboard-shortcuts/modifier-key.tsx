import type { JSX } from "react"

const MODIFIER_KEYS = {
  APPLE: "⌘",
  OTHER: "Ctrl",
} as const

export const ModifierKey = (): JSX.Element => (
  <>
    <span className="hidden apple:inline">{MODIFIER_KEYS.APPLE}</span>
    <span className="apple:hidden">{MODIFIER_KEYS.OTHER}</span>
  </>
)
