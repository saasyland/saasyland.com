import { describe, expect, it, vi } from "vite-plus/test"

import { TOOL_PACKAGES, bunfigOption } from "~/scripts/dependencies"
import { installTools, toolInstallArguments } from "~/scripts/install-tools"

const PASSED = 0
const FAILED = 1

describe("installTools", () => {
  it("installs each tool package from its own lockfile, with the release age of the root bunfig.toml", () => {
    const run = vi.fn(() => PASSED)

    expect(installTools(run)).toStrictEqual([])
    expect(run.mock.calls).toStrictEqual(TOOL_PACKAGES.map((directory) => [toolInstallArguments(directory)]))
    expect(toolInstallArguments("tools/sonar")).toStrictEqual([
      "install",
      "--cwd",
      "tools/sonar",
      bunfigOption("tools/sonar"),
      "--frozen-lockfile",
    ])
  })

  it("names every tool package whose install failed", () => {
    expect(installTools(() => FAILED)).toStrictEqual(TOOL_PACKAGES)
  })
})
