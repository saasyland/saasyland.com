import { ChildProcess, spawn } from "node:child_process"
import { once } from "node:events"
import { PassThrough } from "node:stream"
import { describe, expect, it, vi } from "vite-plus/test"

import { PLAYWRIGHT } from "~/src/integrations/playwright/playwright.constants"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"

import { listBrowserTests } from "~/src/lib/checks/flow-inventory"
import { jsonFileText } from "~/src/lib/encoding/json-file"
import { packageExecutable } from "~/src/lib/programs/executables"

import { PLAYWRIGHT_CONFIG_DIRECTORY } from "~/e2e/playwright.config"

vi.mock(import("node:child_process"), { spy: true })

const SPEC = "home.spec.ts"
const TITLE = "shows the landing page"
const LISTING = jsonFileText({
  errors: [],
  suites: [{ specs: [{ file: SPEC, tests: [{ expectedStatus: PLAYWRIGHT.EXPECTED_STATUS.PASSED }], title: TITLE }], title: SPEC }],
})

const listing = (): { child: ChildProcess; stdout: PassThrough } => {
  const child = new ChildProcess()
  const stdout = new PassThrough()
  child.stdout = stdout
  vi.mocked(spawn).mockReturnValueOnce(child)

  return { child, stdout }
}

describe(listBrowserTests, () => {
  it("names each test that Playwright lists for the pull request project", async () => {
    const { child, stdout } = listing()
    const tests = listBrowserTests()

    stdout.end(LISTING)
    await once(stdout, "end")
    child.emit("close", 0)

    await expect(tests).resolves.toStrictEqual([{ skipped: false, spec: SPEC, title: TITLE }])
    expect(spawn).toHaveBeenLastCalledWith(
      packageExecutable({ name: PROGRAMS.PACKAGE.VP }),
      ["exec", "playwright", "test", "--config", PLAYWRIGHT_CONFIG_DIRECTORY, "--list", "--reporter=json", "--project=chromium"],
      { stdio: ["ignore", "pipe", "ignore"] },
    )
  })

  it("fails when Playwright cannot start", async () => {
    const { child } = listing()
    const tests = listBrowserTests()

    child.emit("error", new Error("spawn ENOENT"))

    await expect(tests).rejects.toThrow(SyntaxError)
  })
})
