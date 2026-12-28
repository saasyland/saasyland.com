import type { Stack } from "@saasyland/stack"
import { useTranslations } from "use-intl/react"

const SELECTOR_UNSAFE = /-/gu

const SELECTOR_SAFE = "_"

export const useStackNames = () => {
  const t = useTranslations("stack")

  const name = ([choiceId, optionId]: Stack["answer"]): string => {
    const key = `${choiceId}.options.${optionId}`

    return t("phrases.name", { label: t.has(key) ? t(key) : optionId, option: optionId.replaceAll(SELECTOR_UNSAFE, SELECTOR_SAFE) })
  }

  return {
    name,
    names: (answers: readonly Stack["answer"][]): string[] => answers.map((answer) => name(answer)),
    requirement: (choiceId: string) => t("phrases.requirement", { choice: choiceId, question: t(`${choiceId}.label`) }),
    topic: (choiceId: string) => t("phrases.topic", { choice: choiceId, question: t(`${choiceId}.label`) }),
  }
}
