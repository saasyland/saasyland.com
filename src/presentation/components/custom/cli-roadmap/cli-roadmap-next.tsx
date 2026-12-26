import type { JSX } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import { useStackNames } from "~/src/hooks/use-stack-names"

import { type CliNextStep, cliArrivingPairs, cliNextSteps } from "~/src/lib/cli/cli"

export const CliRoadmapNext = (): JSX.Element => {
  const t = useTranslations("stack.repository-facts.roadmap")
  const format = useFormatter()
  const { list, name, requirement } = useStackNames()

  const describeStep = ({ answers, withoutChoices }: CliNextStep): string => {
    const names = answers.map((answer) => name(answer))
    if (withoutChoices.length === 0) {
      return format.list(names)
    }

    const requirements = format.list(
      withoutChoices.map((choiceId) => requirement(choiceId)),
      { type: "disjunction" },
    )

    return format.list([...names, t("without", { requirements })])
  }

  const steps = [
    ...cliArrivingPairs().map((pair) => t("together", { answers: list({ answers: pair, type: "conjunction" }) })),
    ...cliNextSteps().map((step) => describeStep(step)),
  ]

  return (
    <ol>
      {steps.map((step) => (
        <li key={step}>{step}</li>
      ))}
    </ol>
  )
}
