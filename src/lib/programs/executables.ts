import { spawn, spawnSync } from "node:child_process"
import { once } from "node:events"
import { accessSync, constants, statSync } from "node:fs"
import { open } from "node:fs/promises"
import { basename, join, resolve } from "node:path"
import process from "node:process"
import { text } from "node:stream/consumers"
import * as zod from "zod"

import { attempt } from "../errors/result.ts"

export const SYSTEM_EXECUTABLE = {
  CWEBP: "cwebp",
  DOCKER: "docker",
  ENV: "env",
  FFMPEG: "ffmpeg",
  FFPROBE: "ffprobe",
  GH: "gh",
  GIT: "git",
  IMG2WEBP: "img2webp",
  LSOF: "lsof",
  MKFIFO: "mkfifo",
  OPENSSL: "openssl",
} as const

export const PACKAGE_EXECUTABLE = {
  PLAYWRIGHT: "playwright",
  REMOTION: "remotion",
  VP: "vp",
} as const

export const isExecutable = (path: string): boolean => {
  const accessed = attempt(() => {
    accessSync(path, constants.X_OK)
  })

  return accessed.ok && statSync(path).isFile()
}

export const systemExecutable = ({
  directories = SYSTEM_DIRECTORIES,
  name,
}: {
  readonly directories?: readonly string[]
  readonly name: string
}): string => {
  const path = directories.map((directory) => join(directory, name)).find((candidate) => isExecutable(candidate)) ?? ""

  if (path !== "") {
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
  const path = environment["npm_execpath"] ?? ""

  if (path !== "") {
    return path
  }

  throw new Error("npm_execpath is not set: start this through bun run, which names its own executable there")
}

export const SYSTEM_DIRECTORIES: readonly string[] = ["/usr/bin", "/bin", "/usr/sbin", "/sbin", "/usr/local/bin", "/opt/homebrew/bin"]

const SCRIPT_ARGUMENTS_START = 2

export const FAILURE_EXIT_CODE = 1

export const SUCCESS_EXIT_CODE = 0

export const scriptArguments = (): string[] => process.argv.slice(SCRIPT_ARGUMENTS_START)

export const APPLY_ARGUMENT = "--apply"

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

export interface CommandResult {
  readonly status: number
  readonly stdout: string
}

export interface CommandOptions {
  readonly capture?: boolean
  readonly cwd?: string
  readonly env?: NodeJS.ProcessEnv
}

export const runCommand = ({
  args,
  capture = false,
  command,
  cwd = process.cwd(),
  env = process.env,
}: CommandOptions & {
  readonly args: readonly string[]
  readonly command: string
}): CommandResult => {
  const { status, stdout } = spawnSync(command, args, { cwd, encoding: "utf8", env, stdio: capture ? "pipe" : "inherit" })

  return { status: status ?? FAILURE_EXIT_CODE, stdout: capture ? stdout : "" }
}

export const EXECUTABLE_VARIABLE = {
  FFMPEG: "FFMPEG",
  FFPROBE: "FFPROBE",
  VP: "VP",
} as const

export type ExecutableVariable = (typeof EXECUTABLE_VARIABLE)[keyof typeof EXECUTABLE_VARIABLE]

const executablePathSchema = zod.string().nonempty().optional()

const INSTALLED_EXECUTABLES: Readonly<Record<ExecutableVariable, () => string>> = {
  [EXECUTABLE_VARIABLE.FFMPEG]: () => systemExecutable({ name: SYSTEM_EXECUTABLE.FFMPEG }),
  [EXECUTABLE_VARIABLE.FFPROBE]: () => systemExecutable({ name: SYSTEM_EXECUTABLE.FFPROBE }),
  [EXECUTABLE_VARIABLE.VP]: () => packageExecutable({ name: PACKAGE_EXECUTABLE.VP }),
}

export const configuredExecutable = (variable: ExecutableVariable): string =>
  executablePathSchema.parse(process.env[variable]) ?? INSTALLED_EXECUTABLES[variable]()

export const PROCESS_OUTPUT = { CAPTURE: "capture", INHERIT: "inherit" } as const

export type ProcessOutput = (typeof PROCESS_OUTPUT)[keyof typeof PROCESS_OUTPUT] | { readonly file: string }

export interface ProcessOptions extends Pick<CommandOptions, "cwd" | "env"> {
  readonly stdin?: "ignore" | "inherit"
  readonly stdout?: ProcessOutput
}

const closeEventSchema = zod.tuple([zod.int().nullable()]).rest(zod.unknown())

interface ProcessStart extends Pick<CommandOptions, "cwd" | "env"> {
  readonly args: readonly string[]
  readonly command: string
  readonly stdin: "ignore" | "inherit"
  readonly stdout: number | "inherit" | "pipe"
}

const finished = async ({ args, command, cwd = process.cwd(), env = process.env, stdin, stdout }: ProcessStart): Promise<CommandResult> => {
  const child = spawn(command, args, { cwd, env, stdio: [stdin, stdout, "inherit"] })
  const [output, closed] = await Promise.all([child.stdout ? text(child.stdout) : "", once(child, "close")])
  const [code] = closeEventSchema.parse(closed)

  return { status: code ?? FAILURE_EXIT_CODE, stdout: output }
}

export const runProcess = async ({
  args,
  command,
  stdin = "ignore",
  stdout = PROCESS_OUTPUT.INHERIT,
  ...options
}: ProcessOptions & {
  readonly args: readonly string[]
  readonly command: string
}): Promise<CommandResult> => {
  if (typeof stdout === "string") {
    return finished({ ...options, args, command, stdin, stdout: stdout === PROCESS_OUTPUT.CAPTURE ? "pipe" : "inherit" })
  }

  await using file = await open(stdout.file, "w")

  return await finished({ ...options, args, command, stdin, stdout: file.fd })
}

export const runOrThrow = async ({ args, program }: { readonly args: readonly string[]; readonly program: string }): Promise<void> => {
  const { status } = await runProcess({ args, command: program })
  if (status === SUCCESS_EXIT_CODE) {
    return
  }

  throw new Error(`${basename(program)} failed: ${args.join(" ")}`)
}
