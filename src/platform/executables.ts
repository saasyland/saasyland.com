import { spawnSync } from "node:child_process"
import { accessSync, constants, statSync } from "node:fs"
import { join, resolve } from "node:path"
import process from "node:process"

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
} as const

export const PACKAGE_EXECUTABLE = {
  PLAYWRIGHT: "playwright",
  REMOTION: "remotion",
  VP: "vp",
} as const

export const isExecutable = (path: string): boolean => {
  try {
    accessSync(path, constants.X_OK)
    return statSync(path).isFile()
  } catch {
    return false
  }
}

export const systemExecutable = (name: string, directories: readonly string[] = SYSTEM_DIRECTORIES): string => {
  const path = directories.map((directory) => join(directory, name)).find((candidate) => isExecutable(candidate))

  if (path === undefined) {
    throw new Error(`${name} is not installed in ${directories.join(", ")}`)
  }

  return path
}

export const packageExecutable = (name: string, root = resolve(import.meta.dirname, "..", "..")): string =>
  join(root, "node_modules", ".bin", name)

export const packageManagerExecutable = (environment: NodeJS.ProcessEnv = process.env): string => {
  const path = environment["npm_execpath"]

  if (path === undefined) {
    throw new Error("npm_execpath is not set: start this through bun run, which names its own executable there")
  }

  return path
}

export const SYSTEM_DIRECTORIES: readonly string[] = ["/usr/bin", "/bin", "/usr/sbin", "/sbin", "/usr/local/bin", "/opt/homebrew/bin"]

const SCRIPT_ARGUMENTS_START = 2

export const FAILURE_EXIT_CODE = 1

export const scriptArguments = (): string[] => process.argv.slice(SCRIPT_ARGUMENTS_START)

export interface CommandResult {
  readonly status: number
  readonly stdout: string
}

export interface CommandOptions {
  readonly capture?: boolean
  readonly cwd?: string
  readonly env?: NodeJS.ProcessEnv
}

export const runCommand = (
  command: string,
  args: readonly string[],
  { capture = false, cwd = process.cwd(), env = process.env }: CommandOptions = {},
): CommandResult => {
  const { status, stdout } = spawnSync(command, args, { cwd, encoding: "utf8", env, stdio: capture ? "pipe" : "inherit" })

  return { status: status ?? FAILURE_EXIT_CODE, stdout: capture ? stdout : "" }
}
