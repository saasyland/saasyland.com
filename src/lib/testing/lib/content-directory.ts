import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { onTestFinished } from "vite-plus/test"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"

import { systemExecutable } from "~/src/lib/programs/executables"

export const createContentDirectory = (files: Readonly<Record<string, string>>): string => {
  const root = mkdtempSync(join(tmpdir(), "content-"))

  onTestFinished(() => {
    rmSync(root, { force: true, recursive: true })
  })
  for (const [path, source] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), source)
  }

  return root
}

export const createTrackedDirectory = (files: Readonly<Record<string, string>>): string => {
  const root = createContentDirectory(files)
  const git = systemExecutable({ name: PROGRAMS.SYSTEM.GIT })

  spawnSync(git, ["init", "--quiet"], { cwd: root })
  spawnSync(git, ["add", "--all"], { cwd: root })

  return root
}

export const mdx = ({
  body = "",
  frontmatter,
}: {
  readonly body?: string
  readonly frontmatter: Readonly<Record<string, unknown>>
}): string =>
  `---\n${Object.entries(frontmatter)
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
    .join("\n")}\n---\n\n${body}`
