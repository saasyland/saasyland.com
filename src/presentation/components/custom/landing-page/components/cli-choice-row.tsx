import { type ComponentProps, type JSX, useId } from "react"

import type { Stack } from "@saasyland/stack"
import { useTranslations } from "use-intl/react"

import { useStackNames } from "~/src/hooks/use-stack-names"

import { cliArrivingOptions, cliOptionState, isCliOptionRuled } from "~/src/lib/cli-configurator"

import { ToggleGroup } from "~/src/presentation/components/shadcn/toggle-group"

import { CliChoiceOption } from "~/src/presentation/components/custom/landing-page/components/cli-choice-option"
import { CliChoiceOptions } from "~/src/presentation/components/custom/landing-page/components/cli-choice-options"

interface CliChoiceRowProps extends Pick<
  ComponentProps<typeof ToggleGroup>,
  "disallowEmptySelection" | "onSelectionChange" | "selectedKeys" | "selectionMode"
> {
  readonly answers: Stack["partialAnswers"]
  readonly choiceId: string
  readonly comingId: string
  readonly options: readonly Stack["option"][]
}

export const CliChoiceRow = ({ answers, choiceId, comingId, options, ...selection }: CliChoiceRowProps): JSX.Element => {
  const t = useTranslations("stack")
  const tCli = useTranslations("pages.landing.cli")
  const labelId = useId()
  const noteId = useId()
  const arrivingId = useId()

  const { list, name } = useStackNames()

  return (
    <div className="grid gap-x-4 gap-y-2 px-4 py-3 md:col-span-2 md:grid-cols-subgrid md:items-baseline md:px-7 md:py-3.5">
      <dt className="text-label text-muted-foreground uppercase" id={labelId}>
        {t(`${choiceId}.label`)}
      </dt>
      <dd className="grid gap-3">
        <ToggleGroup
          aria-labelledby={labelId}
          className="flex-wrap gap-1.5 has-[>fieldset]:grid has-[>fieldset]:w-full has-[>fieldset]:gap-y-3 sm:has-[>fieldset]:grid-cols-[auto_1fr] sm:has-[>fieldset]:items-baseline sm:has-[>fieldset]:gap-y-1.5"
          {...selection}
        >
          <CliChoiceOptions choiceId={choiceId} options={options}>
            {(option) => (
              <CliChoiceOption
                choiceId={choiceId}
                comingId={comingId}
                key={option.id}
                option={option}
                state={cliOptionState({
                  answers,
                  choiceId,
                  ids: { arriving: `${arrivingId}-${option.id}`, coming: comingId, note: noteId },
                  option,
                })}
              />
            )}
          </CliChoiceOptions>
        </ToggleGroup>
        {cliArrivingOptions({ choiceId, options }).map(({ arrivesWith, option }) => (
          <p className="text-spec text-pretty text-muted-foreground" id={`${arrivingId}-${option.id}`} key={option.id}>
            {tCli("arriving", { answers: list({ answers: arrivesWith, type: "disjunction" }), option: name([choiceId, option.id]) })}
          </p>
        ))}
        {options.some((option) => isCliOptionRuled(option)) && (
          <p className="text-spec text-pretty text-muted-foreground" id={noteId}>
            {t(`${choiceId}.note`)}
          </p>
        )}
      </dd>
    </div>
  )
}
