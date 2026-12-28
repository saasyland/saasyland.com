import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { useFormat } from "~/src/hooks/intl/use-format"
import { useStackNames } from "~/src/hooks/site/use-stack-names"

import { cliLaterGroups } from "~/src/lib/cli/cli"

export const CliRoadmapLater = (): JSX.Element => {
  const t = useTranslations("stack.repository-facts.roadmap")
  const format = useFormat()
  const { names } = useStackNames()

  const groups = cliLaterGroups().map(({ answers, group }) => t(`groups.${group}`, { options: format.list(names(answers)) }))

  return <p>{t("later", { groups: format.list(groups) })}</p>
}
