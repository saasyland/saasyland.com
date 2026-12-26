import type { JSX } from "react"

import { type KeyboardShortcut, MODIFIER_KEY } from "~/src/data/navigation.constants"

import { Kbd, KbdGroup } from "~/src/presentation/components/shadcn/kbd"

import { ModifierKey } from "~/src/presentation/components/custom/keyboard-shortcuts/modifier-key"

export const ShortcutKeys = ({ keys }: Pick<KeyboardShortcut, "keys">): JSX.Element => (
  <KbdGroup>
    {keys.map((key) => (
      <Kbd key={key}>{key === MODIFIER_KEY ? <ModifierKey /> : key}</Kbd>
    ))}
  </KbdGroup>
)
