import { randomUUID } from "node:crypto"
import { existsSync, mkdirSync, renameSync, symlinkSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
import process from "node:process"

import type { Testing } from "~/src/modules/_core/types/testing"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { readJsonLines } from "~/src/lib/testing/lib/json-lines"

const EXECUTABLE_MODE = 0o755
const CALLS_FILE = "calls.jsonl"
const PROGRAM_FILE = "program.cjs"
const LAUNCHERS = resolve("node_modules", ".cache", "fake-executables")
const LAUNCHER = `#!${process.execPath}
const { dirname, join } = require("node:path")
require(join(dirname(process.argv[1]), ${JSON.stringify(PROGRAM_FILE)}))
`

const launcherPath = (): string => {
  const path = join(LAUNCHERS, encodeURIComponent(process.execPath))

  if (!existsSync(path)) {
    const draft = `${path}.${randomUUID()}`
    mkdirSync(LAUNCHERS, { recursive: true })
    writeFileSync(draft, LAUNCHER, { mode: EXECUTABLE_MODE })
    renameSync(draft, path)
  }

  return path
}

export const createFakeExecutable = ({ name, source }: { readonly name: string; readonly source: string }): Testing["fakeExecutable"] => {
  const directory = createContentDirectory({ [CALLS_FILE]: "" })
  const calls = join(directory, CALLS_FILE)
  const path = join(directory, name)
  writeFileSync(
    join(directory, PROGRAM_FILE),
    `const args = process.argv.slice(2)\nrequire("node:fs").appendFileSync(${JSON.stringify(calls)}, JSON.stringify(args) + "\\n")\n${source}\n`,
  )
  symlinkSync(launcherPath(), path)

  return {
    calls: () => testingZodSchemas.calls.parse(readJsonLines(calls)),

    path,
  }
}
