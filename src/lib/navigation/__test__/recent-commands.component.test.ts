import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { SEARCH } from "~/src/modules/_core/constants/search"
import { STORAGE } from "~/src/modules/_core/constants/storage"
import type { CommandPalette } from "~/src/modules/_core/types/command-palette"

import { recentCommandsFrom, rememberRecentCommand, storedRecentCommands } from "~/src/lib/navigation/recent-commands"
import { present } from "~/src/lib/testing/lib/present"

import { ROUTES } from "~/src/routes"

const commandTo = (to: string): CommandPalette["recentCommand"] => ({
  detail: `Detail of ${to}`,
  group: "pages",
  title: `Title of ${to}`,
  to,
})

const refusedStorage = {
  getItem: () => {
    throw new DOMException("Blocked", "SecurityError")
  },

  setItem: () => {
    throw new DOMException("Blocked", "SecurityError")
  },
}

beforeEach(() => {
  globalThis.localStorage.clear()
})

describe(storedRecentCommands, () => {
  it("reads the stored text, or an empty list when nothing is stored or the browser refuses the storage", () => {
    expect(storedRecentCommands()).toBe("[]")

    globalThis.localStorage.setItem(SEARCH.RECENT_COMMANDS.STORAGE_KEY, JSON.stringify([commandTo(ROUTES.ADMIN.INDEX)]))

    expect(storedRecentCommands()).toBe(JSON.stringify([commandTo(ROUTES.ADMIN.INDEX)]))

    vi.stubGlobal(STORAGE.LOCAL, refusedStorage)

    expect(storedRecentCommands()).toBe("[]")
  })
})

describe(recentCommandsFrom, () => {
  it("keeps the four fields of each command", () => {
    const stored = JSON.stringify([{ ...commandTo(ROUTES.ADMIN.INDEX), icon: "History" }])

    expect(recentCommandsFrom(stored)).toStrictEqual([commandTo(ROUTES.ADMIN.INDEX)])
  })

  it("reads nothing from broken JSON, a wrong shape or a list longer than the limit", () => {
    const tooMany = Array.from({ length: SEARCH.RECENT_COMMANDS.LIMIT + 1 }, (_, index) => commandTo(`/admin/${index}`))

    expect(recentCommandsFrom("{")).toStrictEqual([])
    expect(recentCommandsFrom(JSON.stringify([{ title: "No path" }]))).toStrictEqual([])
    expect(recentCommandsFrom(JSON.stringify(tooMany))).toStrictEqual([])
  })
})

describe(rememberRecentCommand, () => {
  it("puts the command first, drops its older copy and keeps the newest up to the limit", () => {
    const older = Array.from({ length: SEARCH.RECENT_COMMANDS.LIMIT }, (_, index) => commandTo(`/admin/${index}`))
    globalThis.localStorage.setItem(SEARCH.RECENT_COMMANDS.STORAGE_KEY, JSON.stringify(older))

    const repeated = present(older[1]?.to)
    const reordered = [repeated, ...older.map(({ to }) => to).filter((to) => to !== repeated)]

    expect(rememberRecentCommand(commandTo(repeated))).toBe(true)
    expect(recentCommandsFrom(storedRecentCommands()).map(({ to }) => to)).toStrictEqual(reordered)

    expect(rememberRecentCommand(commandTo("/admin/new"))).toBe(true)
    expect(recentCommandsFrom(storedRecentCommands()).map(({ to }) => to)).toStrictEqual(
      ["/admin/new", ...reordered].slice(0, SEARCH.RECENT_COMMANDS.LIMIT),
    )
  })

  it("answers false when the browser refuses the storage", () => {
    vi.stubGlobal(STORAGE.LOCAL, refusedStorage)

    expect(rememberRecentCommand(commandTo(ROUTES.ADMIN.INDEX))).toBe(false)
  })
})
