import { ChildProcess, spawn } from "node:child_process"
import { once } from "node:events"
import { PassThrough } from "node:stream"
import { describe, expect, it, vi } from "vite-plus/test"

import { PLAYWRIGHT } from "~/src/integrations/playwright/playwright.constants"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"

import { listBrowserTests, readBrowserTestList } from "~/src/lib/checks/flow-inventory"
import { packageExecutable } from "~/src/lib/programs/executables"

import { PLAYWRIGHT_CONFIG_DIRECTORY } from "~/e2e/playwright.config"

vi.mock(import("node:child_process"), { spy: true })

const SPEC = "home.spec.ts"
const TITLE = "shows the landing page"
const LISTING = JSON.stringify({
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

const print = async ({
  child,
  output,
  stdout,
}: {
  readonly child: ChildProcess
  readonly output: string
  readonly stdout: PassThrough
}): Promise<void> => {
  stdout.end(output)
  await once(stdout, "end")
  child.emit("close", 0)
}

describe(readBrowserTestList, () => {
  it("returns the JSON that Playwright prints when it lists the pull request project", async () => {
    const started = listing()
    const list = readBrowserTestList()

    await print({ ...started, output: LISTING })

    await expect(list).resolves.toBe(LISTING)
    expect(spawn).toHaveBeenLastCalledWith(
      packageExecutable({ name: PROGRAMS.PACKAGE.VP }),
      ["exec", "playwright", "test", "--config", PLAYWRIGHT_CONFIG_DIRECTORY, "--list", "--reporter=json", "--project=chromium"],
      { stdio: ["ignore", "pipe", "ignore"] },
    )
  })

  it("returns what it read when Playwright cannot start", async () => {
    const { child } = listing()
    const list = readBrowserTestList()

    child.emit("error", new Error("spawn ENOENT"))

    await expect(list).resolves.toBe("")
  })
})

describe(listBrowserTests, () => {
  it("names each test that Playwright lists", async () => {
    const started = listing()
    const tests = listBrowserTests()

    await print({ ...started, output: LISTING })

    await expect(tests).resolves.toStrictEqual([{ skipped: false, spec: SPEC, title: TITLE }])
  })
})
