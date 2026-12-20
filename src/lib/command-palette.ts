import type { LucideIcon } from "lucide-react"

export interface PaletteEntry {
  readonly detail: string
  readonly icon: LucideIcon
  readonly title: string
}

export const paletteText = ({ detail, title }: Pick<PaletteEntry, "detail" | "title">): string => `${title} ${detail}`
