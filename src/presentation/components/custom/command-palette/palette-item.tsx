import type { ComponentProps, JSX } from "react"

import { CornerDownLeft } from "lucide-react"

import type { CommandPalette } from "~/src/modules/_core/types/command-palette"

import { paletteText } from "~/src/lib/navigation/command-palette"

import { CommandItem, CommandShortcut } from "~/src/presentation/components/shadcn/command"

interface PaletteItemProps extends Omit<ComponentProps<typeof CommandItem>, "children" | "className" | "textValue"> {
  readonly entry: CommandPalette["entry"]
}

export const PaletteItem = ({ entry, ...props }: PaletteItemProps): JSX.Element => (
  <CommandItem className="gap-3 rounded-md px-2 py-1.5" textValue={paletteText(entry)} {...props}>
    <span
      aria-hidden
      className="flex size-8 shrink-0 items-center justify-center rounded-sm border border-border bg-background text-muted-foreground transition-colors duration-150 ease-exp group-data-focused/command-item:border-foreground/15 group-data-focused/command-item:text-foreground"
    >
      <entry.icon className="size-4" strokeWidth={1.75} />
    </span>
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="truncate text-body-sm font-medium text-foreground">{entry.title}</span>
      {Boolean(entry.detail) && <span className="truncate text-spec text-muted-foreground">{entry.detail}</span>}
    </span>
    <CommandShortcut aria-hidden className="opacity-0 transition-opacity duration-150 ease-exp group-data-focused/command-item:opacity-100">
      <CornerDownLeft className="size-3.5" strokeWidth={1.75} />
    </CommandShortcut>
  </CommandItem>
)
