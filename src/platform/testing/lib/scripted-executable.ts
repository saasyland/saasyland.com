import { readFileSync } from "node:fs"
import { join } from "node:path"
import * as zod from "zod"

import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"
import { type FakeExecutable, createFakeExecutable } from "~/src/platform/testing/lib/fake-executable"

const INPUTS_FILE = "inputs.jsonl"
const LAST = -1
const UNEXPECTED_CALL_STATUS = 97

export interface ScriptedAnswer {
  readonly args: readonly string[]
  readonly readsInput?: boolean
  readonly status?: number
  readonly stdout?: string
}

export interface ScriptedExecutable extends FakeExecutable {
  readonly inputs: () => string[]
}

export const createScriptedExecutable = ({
  answers,
  name,
}: {
  readonly answers: readonly ScriptedAnswer[]
  readonly name: string
}): ScriptedExecutable => {
  const inputs = join(createContentDirectory({ [INPUTS_FILE]: "" }), INPUTS_FILE)
  const fake = createFakeExecutable({
    name,
    source: `const fs = require("node:fs")
const answer = ${JSON.stringify(answers)}.find((candidate) => candidate.args.every((arg, index) => args[index] === arg))
if (answer === undefined) {
  process.stderr.write("unexpected call: " + args.join(" "))
  process.exit(${String(UNEXPECTED_CALL_STATUS)})
}
if (answer.readsInput) {
  fs.appendFileSync(${JSON.stringify(inputs)}, JSON.stringify(fs.readFileSync(0, "utf8")) + "\\n")
}
process.stdout.write(answer.stdout ?? "")
process.exit(answer.status ?? 0)`,
  })

  return {
    ...fake,

    inputs: () =>
      readFileSync(inputs, "utf8")
        .split("\n")
        .slice(0, LAST)
        .map((line) => zod.string().parse(JSON.parse(line))),
  }
}
