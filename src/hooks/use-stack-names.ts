import type { Stack } from "@saasyland/stack"
import { useFormatter, useTranslations } from "use-intl/react"

const SELECTOR_UNSAFE = /-/gu

const SELECTOR_SAFE = "_"

interface AnswerList {
  readonly answers: readonly Stack["answer"][]
  readonly type: "conjunction" | "disjunction"
}

export interface StackNames {
  readonly list: (answerList: AnswerList) => string
  readonly name: (answer: Stack["answer"]) => string
  readonly requirement: (choiceId: string) => string
  readonly topic: (choiceId: string) => string
}

export const useStackNames = (): StackNames => {
  const t = useTranslations("stack")
  const format = useFormatter()

  const name = ([choiceId, optionId]: Stack["answer"]): string => {
    const key = `${choiceId}.options.${optionId}`

    return t("phrases.name", { label: t.has(key) ? t(key) : optionId, option: optionId.replaceAll(SELECTOR_UNSAFE, SELECTOR_SAFE) })
  }

  return {
    list: ({ answers, type }) =>
      format.list(
        answers.map((answer) => name(answer)),
        { type },
      ),

    name,
    requirement: (choiceId) => t("phrases.requirement", { choice: choiceId, question: t(`${choiceId}.label`) }),
    topic: (choiceId) => t("phrases.topic", { choice: choiceId, question: t(`${choiceId}.label`) }),
  }
}
