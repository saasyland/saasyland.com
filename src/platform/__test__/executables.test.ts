import { chmodSync, mkdirSync, realpathSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import process from "node:process"
import { describe, expect, it, onTestFinished } from "vite-plus/test"

import {
  FAILURE_EXIT_CODE,
  PACKAGE_EXECUTABLE,
  SYSTEM_DIRECTORIES,
  SYSTEM_EXECUTABLE,
  isExecutable,
  packageExecutable,
  packageManagerExecutable,
  runCommand,
  scriptArguments,
  systemExecutable,
} from "~/src/platform/executables"
import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"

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

const EXIT_CODE = 3

describe("runCommand", () => {
  it("returns the exit status and, when asked to capture it, the output", () => {
    expect(
      runCommand(process.execPath, ["-e", `process.stdout.write("out"); process.exit(${String(EXIT_CODE)})`], { capture: true }),
    ).toStrictEqual({
      status: EXIT_CODE,
      stdout: "out",
    })
  })

  it("passes the output through and the environment it is given", () => {
    expect(
      runCommand(process.execPath, ["-e", "process.exit(Number(process.env.EXIT_WITH))"], { env: { ...process.env, EXIT_WITH: "0" } }),
    ).toStrictEqual({
      status: 0,
      stdout: "",
    })
    expect(runCommand(process.execPath, ["-e", ""])).toStrictEqual({ status: 0, stdout: "" })
  })

  it("runs the command in the directory it is given", () => {
    const directory = realpathSync(tmpdir())

    expect(runCommand(process.execPath, ["-e", "process.stdout.write(process.cwd())"], { capture: true, cwd: directory })).toStrictEqual({
      status: 0,
      stdout: directory,
    })
  })

  it("reports a command killed by a signal as a failure", () => {
    expect(runCommand(process.execPath, ["-e", 'process.kill(process.pid, "SIGKILL")'], { capture: true }).status).toBe(FAILURE_EXIT_CODE)
  })
})

describe("scriptArguments", () => {
  it("returns the arguments after the runtime and the script", () => {
    const { argv } = process
    onTestFinished(() => {
      process.argv = argv
    })
    process.argv = ["/usr/local/bin/bun", "scripts/check-flows.ts", "--list", "admin"]

    expect(scriptArguments()).toStrictEqual(["--list", "admin"])
  })
})
