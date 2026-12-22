import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"

import { RECENT_COMMANDS } from "~/src/modules/_core/constants/search"
import { WEB_STORAGE } from "~/src/modules/_core/constants/web-storage"

import { type RecentCommand, recentCommandsFrom, rememberRecentCommand, storedRecentCommands } from "~/src/lib/recent-commands"

const commandTo = (to: string): RecentCommand => ({ detail: `Detail of ${to}`, group: "pages", title: `Title of ${to}`, to })

const refusedStorage = {
  getItem: () => {
    throw new DOMException("Blocked", "SecurityError")
  },

  setItem: () => {
    throw new DOMException("Blocked", "SecurityError")
  },
}

afterEach(() => {
  vi.unstubAllGlobals()
  globalThis.localStorage.clear()
})

describe("storedRecentCommands", () => {
  it("reads the stored text, or an empty list when nothing is stored or the browser refuses the storage", () => {
    expect(storedRecentCommands()).toBe("[]")

    globalThis.localStorage.setItem(RECENT_COMMANDS.STORAGE_KEY, JSON.stringify([commandTo("/admin")]))

    expect(storedRecentCommands()).toBe(JSON.stringify([commandTo("/admin")]))

    vi.stubGlobal(WEB_STORAGE.LOCAL, refusedStorage)

    expect(storedRecentCommands()).toBe("[]")
  })
})

describe("recentCommandsFrom", () => {
  it("keeps the four fields of each command", () => {
    const stored = JSON.stringify([{ ...commandTo("/admin"), icon: "History" }])

    expect(recentCommandsFrom(stored)).toStrictEqual([commandTo("/admin")])
  })

  it("reads nothing from broken JSON, a wrong shape or a list longer than the limit", () => {
    const tooMany = Array.from({ length: RECENT_COMMANDS.LIMIT + 1 }, (_, index) => commandTo(`/admin/${index}`))

    expect(recentCommandsFrom("{")).toStrictEqual([])
    expect(recentCommandsFrom(JSON.stringify([{ title: "No path" }]))).toStrictEqual([])
    expect(recentCommandsFrom(JSON.stringify(tooMany))).toStrictEqual([])
  })
})

describe("rememberRecentCommand", () => {
  it("puts the command first, drops its older copy and keeps the newest up to the limit", () => {
    const older = Array.from({ length: RECENT_COMMANDS.LIMIT }, (_, index) => commandTo(`/admin/${index}`))
    globalThis.localStorage.setItem(RECENT_COMMANDS.STORAGE_KEY, JSON.stringify(older))

    const [, olderCopy] = older
    const repeated = present(olderCopy).to
    const reordered = [repeated, ...older.map(({ to }) => to).filter((to) => to !== repeated)]

    expect(rememberRecentCommand(commandTo(repeated))).toBe(true)
    expect(recentCommandsFrom(storedRecentCommands()).map(({ to }) => to)).toStrictEqual(reordered)

    expect(rememberRecentCommand(commandTo("/admin/new"))).toBe(true)
    expect(recentCommandsFrom(storedRecentCommands()).map(({ to }) => to)).toStrictEqual(
      ["/admin/new", ...reordered].slice(0, RECENT_COMMANDS.LIMIT),
    )
  })

  it("answers false when the browser refuses the storage", () => {
    vi.stubGlobal(WEB_STORAGE.LOCAL, refusedStorage)

    expect(rememberRecentCommand(commandTo("/admin"))).toBe(false)
  })
})
