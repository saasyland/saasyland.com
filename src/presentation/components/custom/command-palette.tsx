import { type JSX, type ReactNode, useEffect, useState } from "react"

import { type NavigateOptions, useRouter } from "@tanstack/react-router"
import { CornerDownLeft, LoaderCircle, type LucideIcon, Search } from "lucide-react"
import { Button, Input, SearchField } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { KEYBOARD_SHORTCUTS } from "~/src/data/navigation"
import { PALETTE_KEY, SHORTCUT_SCOPE } from "~/src/data/navigation.constants"

import { CommandDialog, CommandEmpty, CommandItem, CommandList, CommandShortcut } from "~/src/presentation/components/shadcn/command"
import { Kbd, KbdGroup } from "~/src/presentation/components/shadcn/kbd"

import { ShortcutKeys } from "~/src/presentation/components/custom/keyboard-shortcuts"
import { ModifierKey } from "~/src/presentation/components/custom/modifier-key"

export interface PaletteEntry {
  readonly detail: string
  readonly icon: LucideIcon
  readonly title: string
}

interface PaletteSession {
  readonly id: number
  readonly isOpen: boolean
}

const opened = (session: PaletteSession): PaletteSession => ({ id: session.id + 1, isOpen: true })

const closed = (session: PaletteSession): PaletteSession => ({ id: session.id, isOpen: false })

const toggled = (session: PaletteSession): PaletteSession => (session.isOpen ? closed(session) : opened(session))

interface PaletteNavigation {
  readonly open: (target: NavigateOptions) => void
  readonly preload: (target: NavigateOptions) => void
}

export const usePaletteNavigation = (onClose: () => void): PaletteNavigation => {
  const router = useRouter()

  return {
    open: (target: NavigateOptions): void => {
      onClose()
      void router.navigate(target)
    },

    preload: (target: NavigateOptions): void => {
      void router.preloadRoute(target)
    },
  }
}

export const paletteText = ({ detail, title }: PaletteEntry): string => `${title} ${detail}`

const PaletteRow = ({ entry }: { readonly entry: PaletteEntry }): JSX.Element => (
  <>
    <span
      aria-hidden
      className="flex size-8 shrink-0 items-center justify-center rounded-sm border border-border bg-background text-muted-foreground transition-colors duration-150 ease-exp group-data-focused/command-item:border-foreground/15 group-data-focused/command-item:text-foreground"
    >
      <entry.icon className="size-4" strokeWidth={1.75} />
    </span>
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="truncate text-body-sm font-medium text-foreground">{entry.title}</span>
      {entry.detail.length > 0 && <span className="truncate text-spec text-muted-foreground">{entry.detail}</span>}
    </span>
    <CommandShortcut aria-hidden className="opacity-0 transition-opacity duration-150 ease-exp group-data-focused/command-item:opacity-100">
      <CornerDownLeft className="size-3.5" strokeWidth={1.75} />
    </CommandShortcut>
  </>
)

interface PaletteItemProps {
  readonly entry: PaletteEntry
  readonly id: string
  readonly onAction: () => void
  readonly onPreload: () => void
}

export const PaletteItem = ({ entry, id, onAction, onPreload }: PaletteItemProps): JSX.Element => (
  <CommandItem className="gap-3 rounded-md px-2 py-1.5" id={id} onAction={onAction} onHoverStart={onPreload} textValue={paletteText(entry)}>
    <PaletteRow entry={entry} />
  </CommandItem>
)

interface PaletteSearchProps {
  readonly isSearching?: boolean
  readonly label: string
}

export const PaletteSearch = ({ isSearching = false, label }: PaletteSearchProps): JSX.Element => (
  <SearchField aria-label={label} autoFocus className="flex items-center gap-3 border-b border-border px-4">
    <Search aria-hidden className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
    <Input
      className="h-13 w-full min-w-0 bg-transparent text-body text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
      placeholder={label}
    />
    {isSearching && <LoaderCircle aria-hidden className="size-4 shrink-0 animate-spin text-muted-foreground" strokeWidth={1.75} />}
  </SearchField>
)

interface PaletteListProps {
  readonly children: ReactNode
  readonly emptyHint: string
  readonly isSearching?: boolean
  readonly label: string
  readonly query: string
}

export const PaletteList = ({ children, emptyHint, isSearching = false, label, query }: PaletteListProps): JSX.Element => {
  const t = useTranslations("components.custom.command-palette")

  return (
    <CommandList
      aria-label={label}
      className="custom-scrollbar max-h-none min-h-0 flex-1 scroll-py-2 overflow-y-auto overscroll-contain p-2"
      renderEmptyState={() => (
        <CommandEmpty className="flex flex-col gap-1 px-6 py-10">
          {isSearching && <span className="text-body-sm text-muted-foreground">{t("searching")}</span>}
          {!isSearching && (
            <>
              <span className="text-body-sm text-foreground">{t("empty", { query: query.trim() })}</span>
              <span className="text-spec text-muted-foreground">{emptyHint}</span>
            </>
          )}
        </CommandEmpty>
      )}
    >
      {children}
    </CommandList>
  )
}

export const PaletteFooter = (): JSX.Element => {
  const t = useTranslations()

  return (
    <div
      aria-hidden
      className="flex items-center gap-4 border-t border-border bg-muted/40 px-4 py-2.5 text-spec text-muted-foreground max-sm:hidden"
    >
      {KEYBOARD_SHORTCUTS.filter(({ scope }) => scope === SHORTCUT_SCOPE.PALETTE).map((shortcut) => (
        <span className="flex items-center gap-1.5" key={shortcut.label}>
          <ShortcutKeys keys={shortcut.keys} />
          {t(shortcut.label)}
        </span>
      ))}
    </div>
  )
}

interface CommandPaletteProps {
  readonly children: (onClose: () => void) => ReactNode
  readonly description: string
  readonly title: string
}

export const CommandPalette = ({ children, description, title }: CommandPaletteProps): JSX.Element => {
  const [session, setSession] = useState<PaletteSession>({ id: 0, isOpen: false })

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key.toUpperCase() === PALETTE_KEY && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        setSession(toggled)
      }
    }
    document.addEventListener("keydown", handleKeyDown)

    return () => {
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [])

  const close = (): void => {
    setSession(closed)
  }

  return (
    <>
      <Button
        aria-keyshortcuts="Meta+K Control+K"
        className="group flex h-8 items-center gap-2 rounded-md border border-border bg-background pr-1.5 pl-2.5 text-body-sm text-muted-foreground transition-colors duration-200 ease-exp outline-none hover:border-foreground/20 hover:text-foreground data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring data-focus-visible:outline-solid lg:w-64"
        onPress={() => {
          setSession(opened)
        }}
      >
        <Search aria-hidden className="size-3.5 shrink-0" strokeWidth={1.75} />
        <span className="sr-only lg:not-sr-only lg:flex-1 lg:text-left">{title}</span>
        <KbdGroup aria-hidden className="hidden lg:inline-flex">
          <Kbd>
            <ModifierKey />
          </Kbd>
          <Kbd>{PALETTE_KEY}</Kbd>
        </KbdGroup>
      </Button>

      <CommandDialog
        className="top-[12vh] gap-0 border-0 shadow-lg sm:max-w-xl"
        description={description}
        isOpen={session.isOpen}
        onOpenChange={close}
        title={title}
      >
        <div className="flex max-h-[min(36rem,calc(100dvh-8rem))] min-h-0 min-w-0 flex-col" data-slot="command" key={session.id}>
          {children(close)}
          <PaletteFooter />
        </div>
      </CommandDialog>
    </>
  )
}
