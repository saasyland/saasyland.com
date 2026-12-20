import type { ComponentProps, JSX } from "react"

import { Dialog } from "~/src/presentation/components/shadcn/dialog"

import { ShortcutsList } from "~/src/presentation/components/custom/keyboard-shortcuts/shortcuts-list"

export const KeyboardShortcutsDialog = (props: Readonly<Omit<ComponentProps<typeof Dialog>, "children" | "className">>): JSX.Element => (
  <Dialog className="sm:max-w-md" {...props}>
    <ShortcutsList />
  </Dialog>
)
