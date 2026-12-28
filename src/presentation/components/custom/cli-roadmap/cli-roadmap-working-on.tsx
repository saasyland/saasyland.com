import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { useFormat } from "~/src/hooks/intl/use-format"
import { useStackNames } from "~/src/hooks/site/use-stack-names"

import { cliArrivingPairs } from "~/src/lib/cli/cli"

export const CliRoadmapWorkingOn = (): JSX.Element => {
  const t = useTranslations("stack.repository-facts.roadmap")
  const format = useFormat()
  const { names } = useStackNames()

  const pairs = cliArrivingPairs().map((answers) => format.list(names(answers)))

  return <>{t("workingOn", { pairs: format.list(pairs) })}</>
}
