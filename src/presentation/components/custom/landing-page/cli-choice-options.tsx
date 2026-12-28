import type { JSX } from "react"

import type { Stack } from "@saasyland/stack"
import { useTranslations } from "use-intl/react"

import { cliOptionGroups, cliOptionState, cliParentChoice } from "~/src/lib/cli/cli-configurator"

import { CliChoiceOption } from "~/src/presentation/components/custom/landing-page/cli-choice-option"
import { CliOptionGroup } from "~/src/presentation/components/custom/landing-page/cli-option-group"

interface CliChoiceOptionsProps {
  readonly answers: Stack["partialAnswers"]
  readonly choiceId: string
  readonly options: readonly Stack["option"][]
}

export const CliChoiceOptions = ({ answers, choiceId, options }: CliChoiceOptionsProps): JSX.Element => {
  const t = useTranslations("stack")
  const parent = cliParentChoice(choiceId)

  if (parent) {
    return (
      <>
        {cliOptionGroups({ options, parent }).map((group) => (
          <CliOptionGroup
            key={group.id}
            label={t(`${parent.id}.options.${group.id}`)}
            shared={group.shared.map(({ id }) => t(`${choiceId}.options.${id}`))}
          >
            {group.options.map((option) => (
              <CliChoiceOption choiceId={choiceId} key={option.id} option={option} state={cliOptionState({ answers, choiceId, option })} />
            ))}
          </CliOptionGroup>
        ))}
      </>
    )
  }

  return (
    <>
      {options.map((option) => (
        <CliChoiceOption choiceId={choiceId} key={option.id} option={option} state={cliOptionState({ answers, choiceId, option })} />
      ))}
    </>
  )
}
