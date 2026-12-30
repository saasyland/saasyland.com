import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { onTestFinished } from "vite-plus/test"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import type { Testing } from "~/src/modules/_core/types/testing"

import { systemExecutable } from "~/src/lib/programs/executables"
import { fileText } from "~/src/lib/testing/lib/content-directory"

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
  execFileSync(systemExecutable({ name: PROGRAMS.SYSTEM.GIT }), [...SETTINGS, ...args], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, ...env },
  }).trim()

export const createGitRepository = (): Testing["gitRepository"] => {
  const path = mkdtempSync(join(tmpdir(), "changelog-"))
  const clone = `${path}-shallow`
  const partial = `${path}-partial`

  onTestFinished(() => {
    for (const directory of [path, clone, partial]) {
      rmSync(directory, { force: true, recursive: true })
    }
  })
  git({ args: ["init", "--quiet", "--initial-branch=main"], cwd: path })

  return {
    clonePartially: (filter) => {
      git({ args: ["config", "uploadpack.allowFilter", "true"], cwd: path })
      git({ args: ["clone", "--quiet", `--filter=${filter}`, "--no-checkout", `file://${path}`, partial], cwd: tmpdir() })

      return partial
    },

    cloneShallow: () => {
      git({ args: ["clone", "--quiet", "--depth=1", `file://${path}`, clone], cwd: tmpdir() })

      return clone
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

    writeFile: ({ file, source }) => {
      mkdirSync(dirname(join(path, file)), { recursive: true })
      writeFileSync(join(path, file), fileText(source))
    },
  }
}
