import {
  CHOICE_GROUP,
  STACK_CHOICES,
  STACK_DEFAULTS,
  STACK_EXTRAS,
  isOptionAvailable,
  isOptionLegal,
  stackZodSchemas,
} from "@saasyland/stack"
import assert from "node:assert/strict"
import type * as zod from "zod"

type Answers = zod.output<typeof stackZodSchemas.answers>

type Selection = Readonly<Record<string, string>>

interface Wanted {
  readonly choice?: string
  readonly extra?: string
  readonly option?: string
}

const DEFAULTS: Readonly<Record<string, unknown>> = STACK_DEFAULTS

const defaultFirst = <Option extends { readonly id: string }>({
  choiceId,
  options,
}: {
  readonly choiceId: string
  readonly options: readonly Option[]
}): Option[] => options.toSorted((first, second) => Number(second.id === DEFAULTS[choiceId]) - Number(first.id === DEFAULTS[choiceId]))

const completions = function* completions({
  index,
  selection,
  wanted,
}: {
  readonly index: number
  readonly selection: Selection
  readonly wanted: Wanted
}): Generator<Answers> {
  const choice = STACK_CHOICES[index]

  if (!choice) {
    const extras = STACK_EXTRAS.filter(({ id }) => id === wanted.extra).filter((extra) => isOptionAvailable(extra, selection))
    const answers = stackZodSchemas.answers.safeParse({ ...selection, [CHOICE_GROUP.EXTRAS]: extras.map(({ id }) => id) })

    if (answers.success && extras.length === Number((wanted.extra ?? "").length > 0)) {
      yield answers.data
    }

    return
  }

  const legal = choice.options.filter((option) => isOptionLegal(option, selection))

  if (legal.length === 0) {
    yield* completions({ index: index + 1, selection, wanted })

    return
  }

  const candidates =
    choice.id === wanted.choice ? legal.filter(({ id }) => id === wanted.option) : defaultFirst({ choiceId: choice.id, options: legal })

  for (const option of candidates) {
    yield* completions({ index: index + 1, selection: { ...selection, [choice.id]: option.id }, wanted })
  }
}

const answersWith = (wanted: Wanted): Answers => {
  const [answers] = completions({ index: 0, selection: {}, wanted })

  assert.ok(answers, `No legal answers choose ${JSON.stringify(wanted)}`)

  return answers
}

export const EVERY_STACK_ANSWER: readonly Answers[] = [
  ...STACK_CHOICES.flatMap((choice) => choice.options.map((option) => answersWith({ choice: choice.id, option: option.id }))),
  ...STACK_EXTRAS.map(({ id }) => answersWith({ extra: id })),
]
