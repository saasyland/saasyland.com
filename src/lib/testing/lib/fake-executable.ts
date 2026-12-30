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
const VALUES_FILE = "values.json"
const LAUNCHERS = resolve("node_modules", ".cache", "fake-executables")
const LAUNCHER = `#!${process.execPath}
const { dirname, join } = require("node:path")
require(join(dirname(process.argv[1]), "${PROGRAM_FILE}"))
`
const RECORDS_CALL = String.raw`const args = process.argv.slice(2)
const values = require("./${VALUES_FILE}")
require("node:fs").appendFileSync(__dirname + "/${CALLS_FILE}", JSON.stringify(args) + "\n")`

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

export const createFakeExecutable = ({
  name,
  source,
  values = {},
}: {
  readonly name: string
  readonly source: string
  readonly values?: object
}): Testing["fakeExecutable"] => {
  const directory = createContentDirectory({
    [CALLS_FILE]: "",
    [PROGRAM_FILE]: `${RECORDS_CALL}\n${source}\n`,
    [VALUES_FILE]: values,
  })
  const calls = join(directory, CALLS_FILE)
  const path = join(directory, name)
  symlinkSync(launcherPath(), path)

  return {
    calls: () => readJsonLines({ path: calls, schema: testingZodSchemas.calls }),
    path,
  }
}
