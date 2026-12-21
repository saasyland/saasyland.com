import type * as ChildProcesses from "node:child_process"
import { ChildProcess, spawn } from "node:child_process"
import { once } from "node:events"
import { PassThrough } from "node:stream"
import { describe, expect, it, vi } from "vite-plus/test"

import { PACKAGE_EXECUTABLE, packageExecutable } from "~/src/platform/executables"
import { EXPECTED_STATUS, listBrowserTests, readBrowserTestList } from "~/src/platform/flow-inventory"

import { PLAYWRIGHT_CONFIG_DIRECTORY } from "~/e2e/playwright.config"

vi.mock("node:child_process", async (importOriginal) => {
  const original = await importOriginal<typeof ChildProcesses>()

  return { ...original, spawn: vi.fn<() => InstanceType<typeof original.ChildProcess>>(() => new original.ChildProcess()) }
})

const SPEC = "home.spec.ts"
const TITLE = "shows the landing page"
const LISTING = JSON.stringify({
  errors: [],
  suites: [{ specs: [{ file: SPEC, tests: [{ expectedStatus: EXPECTED_STATUS.PASSED }], title: TITLE }], title: SPEC }],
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

describe("readBrowserTestList", () => {
  it("returns the JSON that Playwright prints when it lists the pull request project", async () => {
    const started = listing()
    const list = readBrowserTestList()

    await print({ ...started, output: LISTING })

    await expect(list).resolves.toBe(LISTING)
    expect(spawn).toHaveBeenLastCalledWith(
      packageExecutable({ name: PACKAGE_EXECUTABLE.VP }),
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

describe("listBrowserTests", () => {
  it("names each test that Playwright lists", async () => {
    const started = listing()
    const tests = listBrowserTests()

    await print({ ...started, output: LISTING })

    await expect(tests).resolves.toStrictEqual([{ skipped: false, spec: SPEC, title: TITLE }])
  })
})
