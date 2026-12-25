import type { JSX } from "react"

import type { Stack } from "@saasyland/stack"
import { useTranslations } from "use-intl/react"

import { cliOptionGroups, cliParentChoice } from "~/src/lib/cli-configurator"

import { CliOptionGroup } from "~/src/presentation/components/custom/landing-page/components/cli-option-group"

interface CliChoiceOptionsProps {
  readonly children: (option: Stack["option"]) => JSX.Element
  readonly choiceId: string
  readonly options: readonly Stack["option"][]
}

export const CliChoiceOptions = ({ children, choiceId, options }: CliChoiceOptionsProps): JSX.Element => {
  const t = useTranslations("stack")
  const parent = cliParentChoice(choiceId)

  if (parent) {
    return (
      <>
        {cliOptionGroups({ options, parent }).map((group) => (
          <CliOptionGroup
            key={group.id}
            label={t(`${parent.id}.options.${group.id}`)}
            shared={group.shared.map((option) => t(`${choiceId}.options.${option.id}`))}
          >
            {group.options.map((option) => children(option))}
          </CliOptionGroup>
        ))}
      </>
    )
  }

  return <>{options.map((option) => children(option))}</>
}
