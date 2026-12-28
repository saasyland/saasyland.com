import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import type { Cli } from "~/src/modules/_core/types/cli"

import { useFormat } from "~/src/hooks/intl/use-format"
import { useStackNames } from "~/src/hooks/site/use-stack-names"

import { cliArrivingPairs, cliNextSteps } from "~/src/lib/cli/cli"

export const CliRoadmapNext = (): JSX.Element => {
  const t = useTranslations("stack.repository-facts.roadmap")
  const format = useFormat()
  const { names, requirement } = useStackNames()

  const describeStep = ({ answers, withoutChoices }: Cli["nextStep"]): string => {
    if (withoutChoices.length === 0) {
      return format.list(names(answers))
    }

    const requirements = format.list(
      withoutChoices.map((choiceId) => requirement(choiceId)),
      I18N.FORMATS.list.disjunction,
    )

    return format.list([...names(answers), t("without", { requirements })])
  }

  const steps = [
    ...cliArrivingPairs().map((pair) => t("together", { answers: format.list(names(pair)) })),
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
