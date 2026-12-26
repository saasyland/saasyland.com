import type { JSX } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import { useStackNames } from "~/src/hooks/use-stack-names"

import { cliArrivingPairs } from "~/src/lib/cli/cli"

export const CliRoadmapWorkingOn = (): JSX.Element => {
  const t = useTranslations("stack.repository-facts.roadmap")
  const format = useFormatter()
  const { list } = useStackNames()

  const pairs = cliArrivingPairs().map((answers) => list({ answers, type: "conjunction" }))

  return <>{t("workingOn", { pairs: format.list(pairs) })}</>
}
