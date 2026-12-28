import type { JSX } from "react"

import { KEYBOARD_SHORTCUTS } from "~/src/modules/_core/constants/keyboard-shortcuts"

import { Kbd, KbdGroup } from "~/src/presentation/components/shadcn/kbd"

import { ModifierKey } from "~/src/presentation/components/custom/keyboard-shortcuts/modifier-key"

export const ShortcutKeys = ({ keys }: Pick<(typeof KEYBOARD_SHORTCUTS.LIST)[number], "keys">): JSX.Element => (
  <KbdGroup>
    {keys.map((key) => (
      <Kbd key={key}>{key === KEYBOARD_SHORTCUTS.KEY.MODIFIER ? <ModifierKey /> : key}</Kbd>
    ))}
  </KbdGroup>
)
