import { join } from "node:path"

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

    inputs: () => testingZodSchemas.texts.parse(readJsonLines(inputs)),
  }
}
