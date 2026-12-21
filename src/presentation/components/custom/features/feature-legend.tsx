import type { ComponentProps, JSX } from "react"

import { Check, CodeXml, type LucideIcon } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { FEATURE_SOURCE, FEATURE_SOURCES, type FeatureSource } from "~/src/data/feature-catalogue"

import { cn } from "~/src/lib/cn"

import { FeatureSourceIcon } from "~/src/presentation/components/custom/features/feature-source-icon"
import { FEATURE_SOURCE_ICON_CLASSES, FEATURE_SOURCE_ICON_IDS } from "~/src/presentation/components/custom/features/feature-source-styles"
import { IconSymbol } from "~/src/presentation/components/custom/icons/icon-symbol"

const SOURCE_ICONS: Record<FeatureSource, LucideIcon> = {
  [FEATURE_SOURCE.CLI]: Check,
  [FEATURE_SOURCE.SITE]: CodeXml,
}

const SOURCE_ICON_STROKE = 2.5

export const FeatureLegend = ({ className, ...props }: ComponentProps<"ul">): JSX.Element => {
  const t = useTranslations("feature-catalogue.sources")

  return (
    <ul
      className={cn(
        "flex w-fit flex-col gap-2 rounded-lg border border-border bg-muted/30 px-4 py-2.5 text-spec text-pretty text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-x-6",
        className,
      )}
      {...props}
    >
      {FEATURE_SOURCES.map((source) => {
        const Icon = SOURCE_ICONS[source]

        return (
          <li className="flex gap-2.5" key={source}>
            <FeatureSourceIcon>
              <IconSymbol className={FEATURE_SOURCE_ICON_CLASSES[source]} symbolId={FEATURE_SOURCE_ICON_IDS[source]}>
                <Icon strokeWidth={SOURCE_ICON_STROKE} />
              </IconSymbol>
            </FeatureSourceIcon>
            {t(source)}
          </li>
        )
      })}
    </ul>
  )
}
