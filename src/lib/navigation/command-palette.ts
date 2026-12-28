import type { CommandPalette } from "~/src/modules/_core/types/command-palette"

export const paletteText = ({ detail, title }: Pick<CommandPalette["entry"], "detail" | "title">): string => `${title} ${detail}`
