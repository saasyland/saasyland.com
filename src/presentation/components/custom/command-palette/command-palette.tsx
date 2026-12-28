import { type ComponentProps, type JSX, type PropsWithChildren, useState } from "react"

import { Search } from "lucide-react"
import { Button, MenuContext } from "react-aria-components"

import { KEYBOARD_SHORTCUTS } from "~/src/modules/_core/constants/keyboard-shortcuts"

import { useKeyboardShortcut } from "~/src/hooks/browser/use-keyboard-shortcut"

import { isPaletteKey } from "~/src/lib/navigation/keyboard-shortcuts"

import { CommandDialog } from "~/src/presentation/components/shadcn/command"
import { Kbd, KbdGroup } from "~/src/presentation/components/shadcn/kbd"

import { PaletteFooter } from "~/src/presentation/components/custom/command-palette/palette-footer"
import { ModifierKey } from "~/src/presentation/components/custom/keyboard-shortcuts/modifier-key"

export const CommandPalette = ({
  children,
  description,
  title,
}: PropsWithChildren<Required<Pick<ComponentProps<typeof CommandDialog>, "description" | "title">>>): JSX.Element => {
  const [isOpen, setIsOpen] = useState(false)
  const [openings, setOpenings] = useState(0)

  const open = (): void => {
    setIsOpen(true)
    setOpenings((count) => count + 1)
  }
  const close = (): void => {
    setIsOpen(false)
  }

  useKeyboardShortcut({ isShortcut: isPaletteKey, onPress: isOpen ? close : open })

  return (
    <>
      <Button
        aria-keyshortcuts="Meta+K Control+K"
        className="group flex h-8 items-center gap-2 rounded-md border border-border bg-background pr-1.5 pl-2.5 text-body-sm text-muted-foreground transition-colors duration-200 ease-exp outline-none hover:border-foreground/20 hover:text-foreground data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring data-focus-visible:outline-solid lg:w-64"
        onPress={open}
      >
        <Search aria-hidden className="size-3.5 shrink-0" strokeWidth={1.75} />
        <span className="sr-only lg:not-sr-only lg:flex-1 lg:text-left">{title}</span>
        <KbdGroup aria-hidden className="hidden lg:inline-flex">
          <Kbd>
            <ModifierKey />
          </Kbd>
          <Kbd>{KEYBOARD_SHORTCUTS.KEY.PALETTE}</Kbd>
        </KbdGroup>
      </Button>

      <CommandDialog
        className="top-[12vh] gap-0 border-0 shadow-lg sm:max-w-xl"
        description={description}
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        title={title}
      >
        <div className="flex max-h-[min(36rem,calc(100dvh-8rem))] min-h-0 min-w-0 flex-col" data-slot="command" key={openings}>
          <MenuContext value={{ onClose: close }}>{children}</MenuContext>
          <PaletteFooter />
        </div>
      </CommandDialog>
    </>
  )
}
