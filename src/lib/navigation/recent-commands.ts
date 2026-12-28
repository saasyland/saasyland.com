import { SEARCH } from "~/src/modules/_core/constants/search"
import { STORAGE } from "~/src/modules/_core/constants/storage"
import type { CommandPalette } from "~/src/modules/_core/types/command-palette"
import { commandPaletteZodSchemas } from "~/src/modules/_core/zod/command-palette"

import { withWebStorage } from "~/src/lib/browser/web-storage"
import { decodeJson } from "~/src/lib/encoding/decode-json"

const NO_RECENT = "[]"

export const storedRecentCommands = (): string =>
  withWebStorage({
    read: (area) => area.getItem(SEARCH.RECENT_COMMANDS.STORAGE_KEY) ?? NO_RECENT,
    storage: STORAGE.LOCAL,
    unavailable: NO_RECENT,
  })

export const recentCommandsFrom = (stored: string): readonly CommandPalette["recentCommand"][] =>
  decodeJson(stored).flatMap((value) => commandPaletteZodSchemas.recent.safeParse(value).data ?? [])

export const rememberRecentCommand = ({ detail, group, title, to }: CommandPalette["recentCommand"]): boolean => {
  const kept = recentCommandsFrom(storedRecentCommands()).filter((command) => command.to !== to)

  return withWebStorage({
    read: (area) => {
      area.setItem(
        SEARCH.RECENT_COMMANDS.STORAGE_KEY,
        JSON.stringify([{ detail, group, title, to }, ...kept].slice(0, SEARCH.RECENT_COMMANDS.LIMIT)),
      )

      return true
    },

    storage: STORAGE.LOCAL,
    unavailable: false,
  })
}
