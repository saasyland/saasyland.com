import type { JSX } from "react"

import type { Stack } from "@saasyland/stack"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"

import type { cliOptionState } from "~/src/lib/cli/cli-configurator"

import { ToggleGroupItem } from "~/src/presentation/components/shadcn/toggle-group"

import { IconUse } from "~/src/presentation/components/custom/icons/icon-use"

interface CliChoiceOptionProps {
  readonly choiceId: string
  readonly option: Stack["option"]
  readonly state: ReturnType<typeof cliOptionState>
}

export const CliChoiceOption = ({
  choiceId,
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
      {...(Boolean(describedBy) && { "aria-describedby": describedBy })}
    >
      {t(`${choiceId}.options.${option.id}`)}
      {isComing && <IconUse className="size-2.5 shrink-0" symbolId={ELEMENT_IDS.CLI_COMING_MARK} />}
    </ToggleGroupItem>
  )
}
