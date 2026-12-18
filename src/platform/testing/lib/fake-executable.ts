import { chmodSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import process from "node:process"
import * as zod from "zod"

import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"

const EXECUTABLE_MODE = 0o755
const LAST = -1
const CALLS_FILE = "calls.jsonl"

const callSchema = zod.array(zod.string())

export interface FakeExecutable {
  readonly calls: () => string[][]
  readonly path: string
}

export const createFakeExecutable = ({ name, source }: { readonly name: string; readonly source: string }): FakeExecutable => {
  const directory = createContentDirectory({ [CALLS_FILE]: "" })
  const calls = join(directory, CALLS_FILE)
  const path = join(directory, name)
  writeFileSync(
    path,
    `#!${process.execPath}\nconst args = process.argv.slice(2)\nrequire("node:fs").appendFileSync(${JSON.stringify(calls)}, JSON.stringify(args) + "\\n")\n${source}\n`,
  )
  chmodSync(path, EXECUTABLE_MODE)

  return {
    calls: () =>
      readFileSync(calls, "utf8")
        .split("\n")
        .slice(0, LAST)
        .map((line) => callSchema.parse(JSON.parse(line))),

    path,
  }
}
