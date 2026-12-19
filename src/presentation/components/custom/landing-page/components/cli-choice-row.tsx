import { type ComponentProps, type JSX, useId } from "react"

import type { Stack } from "@saasyland/stack"
import { useTranslations } from "use-intl/react"

import { useStackNames } from "~/src/hooks/use-stack-names"

import { CLI_COMING_MARK_CLASS } from "~/src/presentation/theme/cli-configurator"

import {
  cliArrivingOptions,
  cliComingMarkId,
  cliOptionGroups,
  cliOptionState,
  cliParentChoice,
  isCliOptionRuled,
} from "~/src/lib/cli-configurator"
import { cn } from "~/src/lib/cn"

import { ToggleGroup, ToggleGroupItem } from "~/src/presentation/components/shadcn/toggle-group"

import { IconUse } from "~/src/presentation/components/custom/icon-symbol"
import { CliOptionGroup } from "~/src/presentation/components/custom/landing-page/components/cli-option-group"

const OPTION_CLASSNAME =
  "h-auto cursor-pointer gap-0.5 rounded-md border border-border px-1.5 py-1 text-spec font-normal text-muted-foreground transition-colors duration-200 ease-exp hover:border-muted-foreground/30 hover:bg-transparent hover:text-foreground data-pressed:bg-muted data-selected:border-transparent data-selected:bg-muted data-selected:text-foreground disabled:border-dashed disabled:opacity-100"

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

  const parent = cliParentChoice(choiceId)

  const item = (option: Stack["option"]): JSX.Element => {
    const { describedBy, isComing, isDisabled, isRuledOut } = cliOptionState({
      answers,
      choiceId,
      ids: { arriving: `${arrivingId}-${option.id}`, coming: comingId, note: noteId },
      option,
    })

    return (
      <ToggleGroupItem
        className={cn(OPTION_CLASSNAME, { "line-through": isRuledOut })}
        id={option.id}
        isDisabled={isDisabled}
        key={option.id}
        {...(describedBy !== "" && { "aria-describedby": describedBy })}
      >
        {t(`${choiceId}.options.${option.id}`)}
        {isComing && <IconUse className={CLI_COMING_MARK_CLASS} id={cliComingMarkId(comingId)} />}
      </ToggleGroupItem>
    )
  }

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
          {!parent && options.map((option) => item(option))}
          {parent &&
            cliOptionGroups({ options, parent }).map((group) => (
              <CliOptionGroup
                key={group.id}
                label={t(`${parent.id}.options.${group.id}`)}
                shared={group.shared.map((option) => t(`${choiceId}.options.${option.id}`))}
              >
                {group.options.map((option) => item(option))}
              </CliOptionGroup>
            ))}
        </ToggleGroup>
        {cliArrivingOptions({ choiceId, options }).map(({ arrivesWith, option }) => (
          <p className="text-spec text-pretty text-muted-foreground" id={`${arrivingId}-${option.id}`} key={option.id}>
            {tCli("arriving", { answers: list(arrivesWith, "disjunction"), option: name([choiceId, option.id]) })}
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
