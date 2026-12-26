import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { Progress, ProgressLabel, ProgressValue } from "~/src/presentation/components/shadcn/progress"

interface MachinesUsedProps {
  readonly limit: number | null
  readonly used: number
}

export const MachinesUsed = ({ limit, used }: MachinesUsedProps): JSX.Element => {
  const t = useTranslations("pages.license.activations")

  if (typeof limit === "number") {
    return (
      <Progress className="max-w-md gap-2 **:data-[slot=progress-indicator]:bg-ring" maxValue={limit} value={used}>
        <ProgressLabel className="text-body-sm font-normal text-muted-foreground">{t("slots")}</ProgressLabel>
        <ProgressValue className="text-body-sm text-foreground">{() => t("count", { limit, used })}</ProgressValue>
      </Progress>
    )
  }

  return <p className="text-body-sm text-muted-foreground">{t("unlimited", { used })}</p>
}
