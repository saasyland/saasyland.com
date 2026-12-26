import { chmodSync, mkdirSync, readFileSync, realpathSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, join } from "node:path"
import process from "node:process"
import { afterEach, describe, expect, it, onTestFinished, vi } from "vite-plus/test"
import * as zod from "zod"

import { attempt } from "~/src/lib/errors/result"
import {
  EXECUTABLE_VARIABLE,
  FAILURE_EXIT_CODE,
  PACKAGE_EXECUTABLE,
  PROCESS_OUTPUT,
  SYSTEM_DIRECTORIES,
  SYSTEM_EXECUTABLE,
  configuredExecutable,
  isExecutable,
  packageExecutable,
  packageManagerExecutable,
  parsedArguments,
  runCommand,
  runOrThrow,
  runProcess,
  runProgram,
  runProgramAsync,
  scriptArguments,
  systemExecutable,
} from "~/src/lib/programs/executables"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"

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

    expect(systemExecutable({ directories: [first, second], name: TOOL })).toBe(join(second, TOOL))

    chmodSync(join(first, TOOL), EXECUTABLE_MODE)

    expect(systemExecutable({ directories: [first, second], name: TOOL })).toBe(join(first, TOOL))
  })

  it("names the directories it searched when none holds the program", () => {
    const { first } = directories()

    expect(() => systemExecutable({ directories: [first], name: "missing" })).toThrow(`missing is not installed in ${first}`)
  })

  it("searches only directories the operating system or its package manager owns, never the inherited PATH", () => {
    expect(SYSTEM_DIRECTORIES).toStrictEqual(["/usr/bin", "/bin", "/usr/sbin", "/sbin", "/usr/local/bin", "/opt/homebrew/bin"])
    expect(systemExecutable({ name: SYSTEM_EXECUTABLE.GIT })).toMatch(/^\/(?:usr|bin|sbin|opt)\//u)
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
    expect(packageExecutable({ name: PACKAGE_EXECUTABLE.VP, root: "/project" })).toBe("/project/node_modules/.bin/vp")
    expect(packageExecutable({ name: PACKAGE_EXECUTABLE.VP })).toBe(join(process.cwd(), "node_modules", ".bin", PACKAGE_EXECUTABLE.VP))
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
      runCommand({
        args: ["-e", `process.stdout.write("out"); process.exit(${EXIT_CODE})`],
        capture: true,
        command: process.execPath,
      }),
    ).toStrictEqual({
      status: EXIT_CODE,
      stdout: "out",
    })
  })

  it("passes the output through and the environment it is given", () => {
    expect(
      runCommand({
        args: ["-e", "process.exit(Number(process.env.EXIT_WITH))"],
        command: process.execPath,
        env: { ...process.env, EXIT_WITH: "0" },
      }),
    ).toStrictEqual({
      status: 0,
      stdout: "",
    })
    expect(runCommand({ args: ["-e", ""], command: process.execPath })).toStrictEqual({ status: 0, stdout: "" })
  })

  it("runs the command in the directory it is given", () => {
    const directory = realpathSync(tmpdir())

    expect(
      runCommand({ args: ["-e", "process.stdout.write(process.cwd())"], capture: true, command: process.execPath, cwd: directory }),
    ).toStrictEqual({
      status: 0,
      stdout: directory,
    })
  })

  it("reports a command killed by a signal as a failure", () => {
    expect(runCommand({ args: ["-e", 'process.kill(process.pid, "SIGKILL")'], capture: true, command: process.execPath }).status).toBe(
      FAILURE_EXIT_CODE,
    )
  })
})

describe("scriptArguments", () => {
  it("returns the arguments after the runtime and the script", () => {
    const { argv } = process
    onTestFinished(() => {
      process.argv = argv
    })
    process.argv = ["/usr/local/bin/bun", "src/lib/checks/check-flows.ts", "--list", "admin"]

    expect(scriptArguments()).toStrictEqual(["--list", "admin"])
  })
})

describe("parsedArguments", () => {
  const schema = zod.tuple([zod.enum(["local", "preview"]), zod.email()])
  const usage = "admin:grant <environment> <email>"

  it("returns the arguments of the script as its schema reads them", () => {
    const { argv } = process
    onTestFinished(() => {
      process.argv = argv
    })
    process.argv = ["/usr/local/bin/bun", "scripts/grant-admin.ts", "local", "ada@example.com"]

    expect(parsedArguments({ schema, usage })).toStrictEqual(["local", "ada@example.com"])
  })

  it("names the command and its arguments when they do not fit the schema", () => {
    const { argv } = process
    onTestFinished(() => {
      process.argv = argv
    })
    process.argv = ["/usr/local/bin/bun", "scripts/grant-admin.ts", "local"]

    expect(() => parsedArguments({ schema, usage })).toThrow("Usage: bun run admin:grant <environment> <email>")
  })
})

describe("runProgram", () => {
  it("runs the program's main when the runtime started the file, and only then, so its test can import it", () => {
    const main = vi.fn<() => void>()

    runProgram({ main, meta: { main: false } })

    expect(main).not.toHaveBeenCalled()

    runProgram({ main, meta: { main: true } })

    expect(main).toHaveBeenCalledOnce()
    expect(import.meta.main).toBe(false)
  })

  it("throws the error of a main that fails, so the runtime exits with it", () => {
    const main = vi.fn<() => void>(() => {
      throw new Error("failed")
    })

    expect(() => {
      runProgram({ main, meta: { main: true } })
    }).toThrow("failed")
  })
})

describe("runProgramAsync", () => {
  it("waits for the main of a program that the runtime started, and runs no other", async () => {
    const main = vi.fn<() => Promise<void>>().mockResolvedValue()

    await runProgramAsync({ main, meta: { main: false } })

    expect(main).not.toHaveBeenCalled()

    await runProgramAsync({ main, meta: { main: true } })

    expect(main).toHaveBeenCalledOnce()
  })

  it("rejects with the error of a main that fails, so the runtime exits with it", async () => {
    const main = vi.fn<() => Promise<void>>().mockRejectedValue(new Error("failed"))

    await expect(runProgramAsync({ main, meta: { main: true } })).rejects.toThrow("failed")
  })
})

describe("configuredExecutable", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("takes the path set in the program's variable", () => {
    vi.stubEnv(EXECUTABLE_VARIABLE.FFMPEG, "/opt/ffmpeg/bin/ffmpeg")

    expect(configuredExecutable(EXECUTABLE_VARIABLE.FFMPEG)).toBe("/opt/ffmpeg/bin/ffmpeg")
  })

  it("falls back to FFmpeg in the system directories and to Vite+ in the project's node_modules when the variable is unset", () => {
    vi.stubEnv(EXECUTABLE_VARIABLE.FFMPEG, undefined)
    vi.stubEnv(EXECUTABLE_VARIABLE.FFPROBE, undefined)
    vi.stubEnv(EXECUTABLE_VARIABLE.VP, undefined)

    expect(attempt(() => configuredExecutable(EXECUTABLE_VARIABLE.FFMPEG))).toStrictEqual(
      attempt(() => systemExecutable({ name: SYSTEM_EXECUTABLE.FFMPEG })),
    )
    expect(attempt(() => configuredExecutable(EXECUTABLE_VARIABLE.FFPROBE))).toStrictEqual(
      attempt(() => systemExecutable({ name: SYSTEM_EXECUTABLE.FFPROBE })),
    )
    expect(configuredExecutable(EXECUTABLE_VARIABLE.VP)).toBe(packageExecutable({ name: PACKAGE_EXECUTABLE.VP }))
  })

  it("refuses an empty variable", () => {
    vi.stubEnv(EXECUTABLE_VARIABLE.VP, "")

    expect(() => configuredExecutable(EXECUTABLE_VARIABLE.VP)).toThrow("Too small")
  })
})

describe("runProcess", () => {
  it("returns the exit status and, when asked to capture it, the output", async () => {
    await expect(
      runProcess({
        args: ["-e", `process.stdout.write("out"); process.exit(${EXIT_CODE})`],
        command: process.execPath,
        stdout: PROCESS_OUTPUT.CAPTURE,
      }),
    ).resolves.toStrictEqual({ status: EXIT_CODE, stdout: "out" })
  })

  it("passes the output and the input through by default or when asked", async () => {
    await expect(runProcess({ args: ["-e", ""], command: process.execPath })).resolves.toStrictEqual({ status: 0, stdout: "" })
    await expect(runProcess({ args: ["-e", ""], command: process.execPath, stdin: "inherit" })).resolves.toStrictEqual({
      status: 0,
      stdout: "",
    })
  })

  it("runs the command in the folder and with the environment it is given", async () => {
    const cwd = realpathSync(createContentDirectory({}))

    await expect(
      runProcess({
        args: ["-e", "process.stdout.write([process.cwd(), process.env.GREETING].join())"],
        command: process.execPath,
        cwd,
        env: { GREETING: "hello" },
        stdout: PROCESS_OUTPUT.CAPTURE,
      }),
    ).resolves.toStrictEqual({ status: 0, stdout: `${cwd},hello` })
  })

  it("writes the output to the file it is given", async () => {
    const file = join(createContentDirectory({}), "output.txt")

    await expect(
      runProcess({ args: ["-e", 'process.stdout.write("saved")'], command: process.execPath, stdout: { file } }),
    ).resolves.toStrictEqual({
      status: 0,
      stdout: "",
    })
    expect(readFileSync(file, "utf8")).toBe("saved")
  })

  it("reports a command killed by a signal as a failure and rejects when the program does not exist", async () => {
    await expect(
      runProcess({ args: ["-e", 'process.kill(process.pid, "SIGKILL")'], command: process.execPath, stdout: PROCESS_OUTPUT.CAPTURE }),
    ).resolves.toStrictEqual({ status: FAILURE_EXIT_CODE, stdout: "" })
    await expect(runProcess({ args: [], command: "/missing/program" })).rejects.toThrow("spawn /missing/program ENOENT")
  })
})

describe("runOrThrow", () => {
  it("resolves when the program succeeds and names the program and its arguments when it fails", async () => {
    await expect(runOrThrow({ args: ["-e", ""], program: process.execPath })).resolves.toBeUndefined()
    await expect(runOrThrow({ args: ["-e", `process.exit(${EXIT_CODE})`], program: process.execPath })).rejects.toThrow(
      `${basename(process.execPath)} failed: -e process.exit(${EXIT_CODE})`,
    )
  })
})
