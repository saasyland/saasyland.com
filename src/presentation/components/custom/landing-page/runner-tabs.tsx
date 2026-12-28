import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { CLI } from "~/src/modules/_core/constants/cli"
import type { Cli } from "~/src/modules/_core/types/cli"

import { ToggleGroup, ToggleGroupItem } from "~/src/presentation/components/shadcn/toggle-group"

interface RunnerTabsProps extends Omit<ComponentProps<typeof ToggleGroup>, "onSelectionChange" | "selectedKeys"> {
  readonly onRunnerChange: (runner: Cli["packageManager"]) => void
  readonly runner: string
}

export const RunnerTabs = ({ className, onRunnerChange, runner, ...props }: RunnerTabsProps): JSX.Element => {
  const t = useTranslations("pages.landing.cli")

  return (
    <ToggleGroup
      aria-label={t("runner")}
      className={cn("w-full gap-1 rounded-none border-b border-border", className)}
      disallowEmptySelection
      onSelectionChange={(keys) => {
        for (const manager of CLI.PACKAGE_MANAGERS) {
          if (keys.has(manager.id)) {
            onRunnerChange(manager)
          }
        }
      }}
      selectedKeys={[runner]}
      selectionMode="single"
      {...props}
    >
      {CLI.PACKAGE_MANAGERS.map((manager) => (
        <ToggleGroupItem
          className="h-auto min-w-0 cursor-pointer rounded-md py-1 text-spec font-normal text-muted-foreground transition-colors duration-200 ease-exp hover:bg-transparent hover:text-foreground data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring data-selected:bg-muted data-selected:text-foreground"
          id={manager.id}
          key={manager.id}
        >
          {manager.id}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
