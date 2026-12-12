import type { JSX, ReactNode } from "react"

import { Check, CodeXml, type LucideIcon } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { FEATURE_SOURCE, FEATURE_SOURCES, type FeatureSource } from "~/src/data/feature-catalogue"
import { FEATURE_STATUS, type FeatureStatus } from "~/src/data/navigation.constants"

import { cn } from "~/src/lib/cn"

import { Badge } from "~/src/presentation/components/shadcn/badge"

import { IconSymbol, IconUse } from "~/src/presentation/components/custom/icon-symbol"

const SOURCE_ICONS: Record<FeatureSource, LucideIcon> = {
  [FEATURE_SOURCE.CLI]: Check,
  [FEATURE_SOURCE.SITE]: CodeXml,
}

const SOURCE_ICON_STROKE = 2.5

const sourceIconId = (source: FeatureSource): string => `feature-source-${source}`

const sourceIconClassName = (source: FeatureSource): string =>
  cn("size-3.5", { "text-muted-foreground": source === FEATURE_SOURCE.SITE, "text-ring": source === FEATURE_SOURCE.CLI })

const SourceIcon = ({ children }: { readonly children: ReactNode }): JSX.Element => (
  <span aria-hidden className="flex h-lh shrink-0 items-center">
    {children}
  </span>
)

interface FeatureCheckProps {
  readonly children: ReactNode
  readonly className?: string
  readonly sources: readonly FeatureSource[]
}

export const FeatureCheck = ({ children, className, sources }: FeatureCheckProps): JSX.Element => {
  const t = useTranslations("feature-catalogue.sources")

  const source = sources.includes(FEATURE_SOURCE.CLI) ? FEATURE_SOURCE.CLI : FEATURE_SOURCE.SITE

  return (
    <li className={cn("flex gap-3", className)}>
      <SourceIcon>
        <IconUse className={sourceIconClassName(source)} id={sourceIconId(source)} />
      </SourceIcon>
      <div className="min-w-0">
        {children}
        <span className="sr-only">{t(source)}</span>
      </div>
    </li>
  )
}

export const FeatureNotOpen = ({ status }: { readonly status: FeatureStatus | undefined }): JSX.Element | false => {
  const t = useTranslations("feature-catalogue.status")

  return (
    status === FEATURE_STATUS.ARRIVING && (
      <Badge className="ms-2 align-middle" variant="neutral">
        {t("arriving")}
      </Badge>
    )
  )
}

export const FeatureLegend = ({ className }: { readonly className?: string }): JSX.Element => {
  const t = useTranslations("feature-catalogue.sources")

  return (
    <ul
      className={cn(
        "flex w-fit flex-col gap-2 rounded-lg border border-border bg-muted/30 px-4 py-2.5 text-spec text-pretty text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-x-6",
        className,
      )}
    >
      {FEATURE_SOURCES.map((source) => (
        <li className="flex gap-2.5" key={source}>
          <SourceIcon>
            <IconSymbol
              className={sourceIconClassName(source)}
              icon={SOURCE_ICONS[source]}
              id={sourceIconId(source)}
              strokeWidth={SOURCE_ICON_STROKE}
            />
          </SourceIcon>
          {t(source)}
        </li>
      ))}
    </ul>
  )
}
