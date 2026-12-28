import { type ComponentProps, type JSX, type PropsWithChildren, useId } from "react"

import type { Stack } from "@saasyland/stack"
import { useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"

import { useFormat } from "~/src/hooks/intl/use-format"
import { useStackNames } from "~/src/hooks/site/use-stack-names"

import { cliArrivingOptions, isCliOptionRuled } from "~/src/lib/cli/cli-configurator"

import { ToggleGroup } from "~/src/presentation/components/shadcn/toggle-group"

interface CliChoiceRowProps extends Pick<
  ComponentProps<typeof ToggleGroup>,
  "disallowEmptySelection" | "onSelectionChange" | "selectedKeys" | "selectionMode"
> {
  readonly choiceId: string
  readonly options: readonly Stack["option"][]
}

export const CliChoiceRow = ({ children, choiceId, options, ...selection }: PropsWithChildren<CliChoiceRowProps>): JSX.Element => {
  const t = useTranslations("stack")
  const tCli = useTranslations("pages.landing.cli")
  const labelId = useId()

  const format = useFormat()
  const { name, names } = useStackNames()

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
          {children}
        </ToggleGroup>
        {cliArrivingOptions({ choiceId, options }).map(({ arrivesWith, option }) => (
          <p
            className="text-spec text-pretty text-muted-foreground"
            id={`${ELEMENT_IDS.CLI_ARRIVING}-${choiceId}-${option.id}`}
            key={option.id}
          >
            {tCli("arriving", {
              answers: format.list(names(arrivesWith), I18N.FORMATS.list.disjunction),
              option: name([choiceId, option.id]),
            })}
          </p>
        ))}
        {options.some((option) => isCliOptionRuled(option)) && (
          <p className="text-spec text-pretty text-muted-foreground" id={`${ELEMENT_IDS.CLI_NOTE}-${choiceId}`}>
            {t(`${choiceId}.note`)}
          </p>
        )}
      </dd>
    </div>
  )
}
