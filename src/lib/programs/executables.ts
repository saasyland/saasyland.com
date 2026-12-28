import { spawn, spawnSync } from "node:child_process"
import { once } from "node:events"
import { accessSync, constants, statSync } from "node:fs"
import { open } from "node:fs/promises"
import { basename, join, resolve } from "node:path"
import process from "node:process"
import { text } from "node:stream/consumers"
import type * as zod from "zod"

import { PROGRAMS } from "../../modules/_core/constants/programs.ts"
import type { Programs } from "../../modules/_core/types/programs.ts"
import { programsZodSchemas } from "../../modules/_core/zod/programs.ts"
import { attempt } from "../errors/result.ts"

export const isExecutable = (path: string): boolean => {
  const accessed = attempt(() => {
    accessSync(path, constants.X_OK)
  })

  return accessed.ok && statSync(path).isFile()
}

export const systemExecutable = ({
  directories = PROGRAMS.DIRECTORIES,
  name,
}: {
  readonly directories?: readonly string[]
  readonly name: string
}): string => {
  const path = directories.map((directory) => join(directory, name)).find((candidate) => isExecutable(candidate))

  if (path) {
    return path
  }

  throw new Error(`${name} is not installed in ${directories.join(", ")}`)
}

export const packageExecutable = ({
  name,
  root = resolve(import.meta.dirname, "..", "..", ".."),
}: {
  readonly name: string
  readonly root?: string
}): string => join(root, "node_modules", ".bin", name)

export const packageManagerExecutable = (environment: NodeJS.ProcessEnv = process.env): string => {
  const path = environment["npm_execpath"]

  if (path) {
    return path
  }

  throw new Error("npm_execpath is not set: start this through bun run, which names its own executable there")
}

const SCRIPT_ARGUMENTS_START = 2

export const scriptArguments = (): string[] => process.argv.slice(SCRIPT_ARGUMENTS_START)

export const parsedArguments = <TArguments>({
  schema,
  usage,
}: {
  readonly schema: zod.ZodType<TArguments>
  readonly usage: string
}): TArguments => {
  const parsed = schema.safeParse(scriptArguments())

  if (parsed.success) {
    return parsed.data
  }

  throw new Error(`Usage: bun run ${usage}`)
}

interface Program<Main> {
  readonly main: Main
  readonly meta: Pick<ImportMeta, "main">
}

export const runProgram = ({ main, meta }: Program<() => void>): void => {
  if (meta.main) {
    main()
  }
}

export const runProgramAsync = async ({ main, meta }: Program<() => Promise<void>>): Promise<void> => {
  if (meta.main) {
    await main()
  }
}

export const runCommand = ({
  args,
  capture = false,
  command,
  cwd = process.cwd(),
  env = process.env,
}: Programs["commandOptions"] & {
  readonly args: readonly string[]
  readonly command: string
}): Programs["commandResult"] => {
  const { status, stdout } = spawnSync(command, args, { cwd, encoding: "utf8", env, stdio: capture ? "pipe" : "inherit" })

  return { status: status ?? PROGRAMS.EXIT_CODE.FAILURE, stdout: capture ? stdout : "" }
}

type ExecutableVariable = (typeof PROGRAMS.VARIABLE)[keyof typeof PROGRAMS.VARIABLE]

const INSTALLED_EXECUTABLES: Readonly<Record<ExecutableVariable, () => string>> = {
  [PROGRAMS.VARIABLE.FFMPEG]: () => systemExecutable({ name: PROGRAMS.SYSTEM.FFMPEG }),
  [PROGRAMS.VARIABLE.FFPROBE]: () => systemExecutable({ name: PROGRAMS.SYSTEM.FFPROBE }),
  [PROGRAMS.VARIABLE.VP]: () => packageExecutable({ name: PROGRAMS.PACKAGE.VP }),
}

export const configuredExecutable = (variable: ExecutableVariable): string =>
  programsZodSchemas.executablePath.parse(process.env[variable]) ?? INSTALLED_EXECUTABLES[variable]()

const finished = async ({
  args,
  command,
  cwd = process.cwd(),
  env = process.env,
  stdin,
  stdout,
}: Pick<Programs["commandOptions"], "cwd" | "env"> & {
  readonly args: readonly string[]
  readonly command: string
  readonly stdin: "ignore" | "inherit"
  readonly stdout: number | "inherit" | "pipe"
}): Promise<Programs["commandResult"]> => {
  const child = spawn(command, args, { cwd, env, stdio: [stdin, stdout, "inherit"] })
  const [output, closed] = await Promise.all([child.stdout ? text(child.stdout) : "", once(child, "close")])
  const [code] = programsZodSchemas.closeEvent.parse(closed)

  return { status: code ?? PROGRAMS.EXIT_CODE.FAILURE, stdout: output }
}

export const runProcess = async ({
  args,
  command,
  stdin = "ignore",
  stdout = PROGRAMS.OUTPUT.INHERIT,
  ...options
}: Programs["processOptions"] & {
  readonly args: readonly string[]
  readonly command: string
}): Promise<Programs["commandResult"]> => {
  if (typeof stdout === "string") {
    return finished({ ...options, args, command, stdin, stdout: stdout === PROGRAMS.OUTPUT.CAPTURE ? "pipe" : "inherit" })
  }

  await using file = await open(stdout.file, "w")

  return await finished({ ...options, args, command, stdin, stdout: file.fd })
}

export const runOrThrow = async ({ args, program }: { readonly args: readonly string[]; readonly program: string }): Promise<void> => {
  const { status } = await runProcess({ args, command: program })
  if (status === PROGRAMS.EXIT_CODE.SUCCESS) {
    return
  }

  throw new Error(`${basename(program)} failed: ${args.join(" ")}`)
}
