import type { ComponentProps, JSX } from "react"

import { Check, CodeXml, type LucideIcon } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { FEATURE } from "~/src/modules/_core/constants/feature"
import type { Feature } from "~/src/modules/_core/types/feature"

import { FeatureSourceIcon } from "~/src/presentation/components/custom/features/feature-source-icon"
import { IconSymbol } from "~/src/presentation/components/custom/icons/icon-symbol"

import { FEATURE_SOURCE_ICON_CLASSES } from "~/src/presentation/styles/classes/features"

const SOURCE_ICONS: Record<Feature["source"], LucideIcon> = {
  [FEATURE.SOURCE.CLI]: Check,
  [FEATURE.SOURCE.SITE]: CodeXml,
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
      {FEATURE.SOURCES.map((source) => {
        const Icon = SOURCE_ICONS[source]

        return (
          <li className="flex gap-2.5" key={source}>
            <FeatureSourceIcon>
              <IconSymbol className={FEATURE_SOURCE_ICON_CLASSES[source]} symbolId={`${ELEMENT_IDS.FEATURE_SOURCE_ICON}-${source}`}>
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
