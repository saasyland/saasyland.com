import { join } from "node:path"
import * as zod from "zod"

import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { type FakeExecutable, createFakeExecutable } from "~/src/lib/testing/lib/fake-executable"
import { readJsonLines } from "~/src/lib/testing/lib/json-lines"

const INPUTS_FILE = "inputs.jsonl"
const UNEXPECTED_CALL_STATUS = 97

const inputsSchema = zod.array(zod.string())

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
    source: String.raw`const fs = require("node:fs")
const answer = ${JSON.stringify(answers)}.find((candidate) => candidate.args.every((arg, index) => args[index] === arg))
if (!answer) {
  process.stderr.write("unexpected call: " + args.join(" "))
  process.exit(${UNEXPECTED_CALL_STATUS})
}
if (answer.readsInput) {
  fs.appendFileSync(${JSON.stringify(inputs)}, JSON.stringify(fs.readFileSync(0, "utf8")) + "\n")
}
process.stdout.write(answer.stdout ?? "")
process.exit(answer.status ?? 0)`,
  })

  return {
    ...fake,

    inputs: () => inputsSchema.parse(readJsonLines(inputs)),
  }
}
