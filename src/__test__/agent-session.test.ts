import { describe, expect, it } from "vite-plus/test"

import { LOCAL_SERVER, TEST_SERVER_PORTS } from "~/src/platform/local-server"

import { ALL_PORTS_TAKEN, freePortMessage } from "~/scripts/agent-session"

describe("freePortMessage", () => {
  it("names the first browser test port that nothing listens on", () => {
    const port = String(TEST_SERVER_PORTS.FIRST + 1)

    expect(freePortMessage((candidate) => candidate === TEST_SERVER_PORTS.FIRST)).toBe(
      `Free browser test port: ${port}. Run browser tests with PLAYWRIGHT_BASE_URL=http://${LOCAL_SERVER.HOST}:${port}.`,
    )
  })

  it("says so when every browser test port is in use", () => {
    expect(freePortMessage(() => true)).toBe(ALL_PORTS_TAKEN)
  })
})
