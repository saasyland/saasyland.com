import { chmodSync, mkdirSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"

import { SYSTEM_DIRECTORIES } from "~/src/data/system-directories"

import {
  PACKAGE_EXECUTABLE,
  SYSTEM_EXECUTABLE,
  isExecutable,
  packageExecutable,
  packageManagerExecutable,
  systemExecutable,
} from "~/src/lib/executables"

const TOOL = "tool"
const SCRIPT = "#!/bin/sh\n"
const EXECUTABLE_MODE = 0o755
const READ_ONLY_MODE = 0o644

const directories = (): { readonly first: string; readonly second: string } => {
  const root = createContentDirectory({ [`first/${TOOL}`]: SCRIPT, [`second/${TOOL}`]: SCRIPT })
  chmodSync(join(root, "first", TOOL), READ_ONLY_MODE)
  chmodSync(join(root, "second", TOOL), EXECUTABLE_MODE)

  return { first: join(root, "first"), second: join(root, "second") }
}

describe("systemExecutable", () => {
  it("takes the first executable file of that name in the fixed directories, in their order", () => {
    const { first, second } = directories()

    expect(systemExecutable(TOOL, [first, second])).toBe(join(second, TOOL))

    chmodSync(join(first, TOOL), EXECUTABLE_MODE)

    expect(systemExecutable(TOOL, [first, second])).toBe(join(first, TOOL))
  })

  it("names the directories it searched when none holds the program", () => {
    const { first } = directories()

    expect(() => systemExecutable("missing", [first])).toThrow(`missing is not installed in ${first}`)
  })

  it("searches only directories the operating system or its package manager owns, never the inherited PATH", () => {
    expect(SYSTEM_DIRECTORIES).toStrictEqual(["/usr/bin", "/bin", "/usr/sbin", "/sbin", "/usr/local/bin", "/opt/homebrew/bin"])
    expect(systemExecutable(SYSTEM_EXECUTABLE.GIT)).toMatch(/^\/(?:usr|bin|sbin|opt)\//u)
  })
})

describe("isExecutable", () => {
  it("accepts an executable file and refuses a directory, a file without an execute bit and a missing path", () => {
    const { first, second } = directories()
    const folder = join(second, "folder")
    mkdirSync(folder)
    chmodSync(folder, EXECUTABLE_MODE)

    expect(isExecutable(join(second, TOOL))).toBe(true)
    expect(isExecutable(join(first, TOOL))).toBe(false)
    expect(isExecutable(folder)).toBe(false)
    expect(isExecutable(join(second, "missing"))).toBe(false)
  })
})

describe("packageExecutable", () => {
  it("runs a package's binary from the project's own node_modules, which bun.lock installs", () => {
    expect(packageExecutable(PACKAGE_EXECUTABLE.VP, "/project")).toBe("/project/node_modules/.bin/vp")
    expect(packageExecutable(PACKAGE_EXECUTABLE.VP)).toBe(join(process.cwd(), "node_modules", ".bin", PACKAGE_EXECUTABLE.VP))
  })
})

describe("packageManagerExecutable", () => {
  it("names the Bun that started the package script, which bun run sets in npm_execpath", () => {
    expect(packageManagerExecutable({ npm_execpath: "/home/runner/.bun/bin/bun" })).toBe("/home/runner/.bun/bin/bun")
    expect(() => packageManagerExecutable({})).toThrow("npm_execpath is not set")
  })
})
