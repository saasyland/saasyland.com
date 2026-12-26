import type { JSX } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import { useStackNames } from "~/src/hooks/use-stack-names"

import { cliLaterGroups } from "~/src/lib/cli/cli"

export const CliRoadmapLater = (): JSX.Element => {
  const t = useTranslations("stack.repository-facts.roadmap")
  const format = useFormatter()
  const { list } = useStackNames()

  const groups = cliLaterGroups().map(({ answers, group }) => t(`groups.${group}`, { options: list({ answers, type: "conjunction" }) }))

  return <p>{t("later", { groups: format.list(groups) })}</p>
}
