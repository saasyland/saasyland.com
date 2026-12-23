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

const git = ({
  args,
  cwd,
  env = {},
}: {
  readonly args: readonly string[]
  readonly cwd: string
  readonly env?: Readonly<Record<string, string>>
}): string =>
  execFileSync(systemExecutable({ name: SYSTEM_EXECUTABLE.GIT }), [...SETTINGS, ...args], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, ...env },
  }).trim()

export interface GitRepository {
  readonly cloneShallow: () => string
  readonly cloneWithoutTrees: () => string
  readonly commit: (commit: { readonly committedAt: string; readonly subject: string }) => string
  readonly path: string
  readonly removeFile: (file: string) => void
  readonly tag: (name: string) => void
  readonly trackMain: () => void
  readonly writeFile: (written: { readonly file: string; readonly source: string }) => void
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
  git({ args: ["init", "--quiet", "--initial-branch=main"], cwd: path })

  return {
    cloneShallow: () => {
      git({ args: ["clone", "--quiet", "--depth=1", `file://${path}`, clone], cwd: tmpdir() })

      return clone
    },

    cloneWithoutTrees: () => {
      git({ args: ["config", "uploadpack.allowFilter", "true"], cwd: path })
      git({ args: ["clone", "--quiet", "--filter=tree:0", "--no-checkout", `file://${path}`, treeless], cwd: tmpdir() })

      return treeless
    },

    commit: ({ committedAt, subject }) => {
      git({ args: ["add", "--all"], cwd: path })
      git({
        args: ["commit", "--quiet", "--allow-empty", `--message=${subject}`],
        cwd: path,
        env: {
          GIT_AUTHOR_DATE: committedAt,
          GIT_COMMITTER_DATE: committedAt,
        },
      })

      return git({ args: ["rev-parse", "HEAD"], cwd: path })
    },

    path,

    removeFile: (file) => {
      rmSync(join(path, file))
    },

    tag: (name) => {
      git({ args: ["tag", name], cwd: path })
    },

    trackMain: () => {
      git({ args: ["update-ref", "refs/remotes/origin/main", "HEAD"], cwd: path })
    },

    writeFile: ({ file, source }) => {
      mkdirSync(dirname(join(path, file)), { recursive: true })
      writeFileSync(join(path, file), source)
    },
  }
}
