import { describe, expect, it } from "vite-plus/test"

import { LOCAL_SERVER, TEST_SERVER_PORTS } from "~/src/data/local-server"

import { sessionNotes } from "~/scripts/agent-session"

const BRANCH = "fix/locale-links"

describe("sessionNotes", () => {
  it("names the branch and the first test port no server listens on", () => {
    const free = TEST_SERVER_PORTS.FIRST + 2

    expect(sessionNotes({ branch: BRANCH, isListening: (port) => port < free })).toStrictEqual([
      `Branch ${BRANCH}.`,
      `Port ${String(free)} is free for this worktree's browser specs: PLAYWRIGHT_BASE_URL=http://${LOCAL_SERVER.HOST}:${String(free)} bunx playwright test e2e/specs/<spec>.spec.ts --project=chromium`,
    ])
  })

  it("says to wait when every test port is taken", () => {
    expect(sessionNotes({ branch: BRANCH, isListening: () => true })).toStrictEqual([
      `Branch ${BRANCH}.`,
      `Every test port from ${String(TEST_SERVER_PORTS.FIRST)} to ${String(TEST_SERVER_PORTS.LAST)} is taken by another worktree's server; wait for one instead of stopping it.`,
    ])
  })
})
