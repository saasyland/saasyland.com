import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { onTestFinished } from "vite-plus/test"

import { SYSTEM_EXECUTABLE, systemExecutable } from "~/src/platform/executables"

const SETTINGS = [
  "-c",
  "user.name=SaaSy Land",
  "-c",
  "user.email=tests@saasyland.com",
  "-c",
  "commit.gpgsign=false",
  "-c",
  "core.hooksPath=/dev/null",
]

const git = (cwd: string, args: readonly string[], env: Readonly<Record<string, string>> = {}): string =>
  execFileSync(systemExecutable(SYSTEM_EXECUTABLE.GIT), [...SETTINGS, ...args], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, ...env },
  }).trim()

export interface GitRepository {
  readonly cloneShallow: () => string
  readonly cloneWithoutTrees: () => string
  readonly commit: (subject: string, committedAt: string) => string
  readonly path: string
  readonly removeFile: (file: string) => void
  readonly tag: (name: string) => void
  readonly writeFile: (file: string, source: string) => void
}

export const createGitRepository = (): GitRepository => {
  const path = mkdtempSync(join(tmpdir(), "changelog-"))
  const clone = `${path}-shallow`
  const treeless = `${path}-treeless`

  onTestFinished(() => {
    for (const directory of [path, clone, treeless]) {
      rmSync(directory, { force: true, recursive: true })
    }
  })
  git(path, ["init", "--quiet", "--initial-branch=main"])

  return {
    cloneShallow: () => {
      git(tmpdir(), ["clone", "--quiet", "--depth=1", `file://${path}`, clone])

      return clone
    },

    cloneWithoutTrees: () => {
      git(path, ["config", "uploadpack.allowFilter", "true"])
      git(tmpdir(), ["clone", "--quiet", "--filter=tree:0", "--no-checkout", `file://${path}`, treeless])

      return treeless
    },

    commit: (subject, committedAt) => {
      git(path, ["add", "--all"])
      git(path, ["commit", "--quiet", "--allow-empty", `--message=${subject}`], {
        GIT_AUTHOR_DATE: committedAt,
        GIT_COMMITTER_DATE: committedAt,
      })

      return git(path, ["rev-parse", "HEAD"])
    },

    path,

    removeFile: (file) => {
      rmSync(join(path, file))
    },

    tag: (name) => {
      git(path, ["tag", name])
    },

    writeFile: (file, source) => {
      mkdirSync(dirname(join(path, file)), { recursive: true })
      writeFileSync(join(path, file), source)
    },
  }
}
