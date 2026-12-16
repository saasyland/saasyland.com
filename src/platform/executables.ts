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
