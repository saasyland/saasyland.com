import type { JSX, PropsWithChildren } from "react"

import { Check, CircleDashed } from "lucide-react"

import { FEATURE_STATUS, type FeatureStatus } from "~/src/data/navigation.constants"

import { cn } from "~/src/lib/cn"

const FEATURE_ICONS = { [FEATURE_STATUS.ARRIVING]: CircleDashed, [FEATURE_STATUS.AVAILABLE]: Check } as const

export const TierFeature = ({ children, status }: PropsWithChildren<{ readonly status: FeatureStatus }>): JSX.Element => {
  const Icon = FEATURE_ICONS[status]

  return (
    <li className="flex items-start gap-3">
      <Icon
        aria-hidden
        className={cn("mt-0.5 size-3.5 shrink-0", {
          "text-muted-foreground/70": status === FEATURE_STATUS.ARRIVING,
          "text-ring": status === FEATURE_STATUS.AVAILABLE,
        })}
        strokeWidth={2.25}
      />
      <span className="text-body-sm text-pretty text-muted-foreground">{children}</span>
    </li>
  )
}
