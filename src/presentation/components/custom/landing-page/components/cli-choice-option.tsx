import type { JSX } from "react"

import type { Stack } from "@saasyland/stack"
import { useTranslations } from "use-intl/react"

import { CLI_COMING_MARK_CLASS } from "~/src/presentation/theme/cli-configurator"

import { type CliOptionState, cliComingMarkId } from "~/src/lib/cli-configurator"
import { cn } from "~/src/lib/cn"

import { ToggleGroupItem } from "~/src/presentation/components/shadcn/toggle-group"

import { IconUse } from "~/src/presentation/components/custom/icons/icon-use"

interface CliChoiceOptionProps {
  readonly choiceId: string
  readonly comingId: string
  readonly option: Stack["option"]
  readonly state: CliOptionState
}

export const CliChoiceOption = ({
  choiceId,
  comingId,
  option,
  state: { describedBy, isComing, isDisabled, isRuledOut },
}: CliChoiceOptionProps): JSX.Element => {
  const t = useTranslations("stack")

  return (
    <ToggleGroupItem
      className={cn(
        "h-auto cursor-pointer gap-0.5 rounded-md border border-border px-1.5 py-1 text-spec font-normal text-muted-foreground transition-colors duration-200 ease-exp hover:border-muted-foreground/30 hover:bg-transparent hover:text-foreground disabled:border-dashed disabled:opacity-100 data-pressed:bg-muted data-selected:border-transparent data-selected:bg-muted data-selected:text-foreground",
        { "line-through": isRuledOut },
      )}
      id={option.id}
      isDisabled={isDisabled}
      {...(describedBy !== "" && { "aria-describedby": describedBy })}
    >
      {t(`${choiceId}.options.${option.id}`)}
      {isComing && <IconUse className={CLI_COMING_MARK_CLASS} symbolId={cliComingMarkId(comingId)} />}
    </ToggleGroupItem>
  )
}
