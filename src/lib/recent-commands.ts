import * as zod from "zod"

import { RECENT_COMMANDS } from "~/src/modules/_core/constants/search"
import { WEB_STORAGE } from "~/src/modules/_core/constants/web-storage"

import { decodeJson } from "~/src/lib/decode-json"
import { withWebStorage } from "~/src/lib/web-storage"

export interface RecentCommand {
  readonly detail: string
  readonly group: string
  readonly title: string
  readonly to: string
}

const NO_RECENT = "[]"

const recentSchema = zod
  .array(zod.object({ detail: zod.string(), group: zod.string(), title: zod.string(), to: zod.string() }))
  .max(RECENT_COMMANDS.LIMIT)

export const storedRecentCommands = (): string =>
  withWebStorage({
    read: (area) => area.getItem(RECENT_COMMANDS.STORAGE_KEY) ?? NO_RECENT,
    storage: WEB_STORAGE.LOCAL,
    unavailable: NO_RECENT,
  })

export const recentCommandsFrom = (stored: string): readonly RecentCommand[] =>
  decodeJson(stored).flatMap((value) => recentSchema.safeParse(value).data ?? [])

export const rememberRecentCommand = ({ detail, group, title, to }: RecentCommand): boolean => {
  const kept = recentCommandsFrom(storedRecentCommands()).filter((command) => command.to !== to)

  return withWebStorage({
    read: (area) => {
      area.setItem(RECENT_COMMANDS.STORAGE_KEY, JSON.stringify([{ detail, group, title, to }, ...kept].slice(0, RECENT_COMMANDS.LIMIT)))

      return true
    },

    storage: WEB_STORAGE.LOCAL,
    unavailable: false,
  })
}
