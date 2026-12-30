import { join } from "node:path"
import { vi } from "vite-plus/test"

import type { Testing } from "~/src/modules/_core/types/testing"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { createFakeExecutable } from "~/src/lib/testing/lib/fake-executable"
import { readJsonLines } from "~/src/lib/testing/lib/json-lines"

const INPUTS_FILE = "inputs.jsonl"
const UNEXPECTED_CALL_STATUS = 97

export const createScriptedExecutable = ({
  answers,
  name,
}: {
  readonly answers: readonly Testing["scriptedAnswer"][]
  readonly name: string
}): Testing["scriptedExecutable"] => {
  const inputs = join(createContentDirectory({ [INPUTS_FILE]: "" }), INPUTS_FILE)
  const fake = createFakeExecutable({
    name,
    source: String.raw`const fs = require("node:fs")
const answer = values.answers.find((candidate) => candidate.args.every((arg, index) => args[index] === arg))
if (!answer) {
  process.stderr.write("unexpected call: " + args.join(" "))
  process.exit(${UNEXPECTED_CALL_STATUS})
}
if (answer.readsInput) {
  fs.appendFileSync(values.inputs, JSON.stringify(fs.readFileSync(0, "utf8")) + "\n")
}
const { status = 0, stdout = "" } = answer
process.stdout.write(typeof stdout === "string" ? stdout : JSON.stringify(stdout))
process.exit(status)`,
    values: { answers, inputs },
  })

  return {
    ...fake,
    inputs: () => readJsonLines({ path: inputs, schema: testingZodSchemas.texts }),
  }
}

export const stubProgram = ({
  answer = {},
  variable,
}: {
  readonly answer?: Omit<Testing["scriptedAnswer"], "args">
  readonly variable: string
}): Testing["scriptedExecutable"] => {
  const program = createScriptedExecutable({ answers: [{ ...answer, args: [] }], name: variable.toLowerCase() })
  vi.stubEnv(variable, program.path)

  return program
}
