import type { JSX, PropsWithChildren } from "react"

import { Check, CircleDashed } from "lucide-react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { FEATURE } from "~/src/modules/_core/constants/feature"
import type { Feature } from "~/src/modules/_core/types/feature"
import { isAvailable } from "~/src/modules/_core/utils/feature"

const FEATURE_ICONS = { [FEATURE.STATUS.ARRIVING]: CircleDashed, [FEATURE.STATUS.AVAILABLE]: Check } as const

export const TierFeature = ({ children, status }: PropsWithChildren<{ readonly status: Feature["status"] }>): JSX.Element => {
  const Icon = FEATURE_ICONS[status]

  return (
    <li className="flex items-start gap-3">
      <Icon
        aria-hidden
        className={cn("mt-0.5 size-3.5 shrink-0", {
          "text-muted-foreground/70": !isAvailable(status),
          "text-ring": isAvailable(status),
        })}
        strokeWidth={2.25}
      />
      <span className="text-body-sm text-pretty text-muted-foreground">{children}</span>
    </li>
  )
}
