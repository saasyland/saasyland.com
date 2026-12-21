import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { FEATURE_SOURCE, type FeatureSource } from "~/src/data/feature-catalogue"

import { cn } from "~/src/lib/cn"

import { FeatureSourceIcon } from "~/src/presentation/components/custom/features/feature-source-icon"
import { FEATURE_SOURCE_ICON_CLASSES, FEATURE_SOURCE_ICON_IDS } from "~/src/presentation/components/custom/features/feature-source-styles"
import { IconUse } from "~/src/presentation/components/custom/icons/icon-use"

interface FeatureCheckProps extends ComponentProps<"li"> {
  readonly sources: readonly FeatureSource[]
}

export const FeatureCheck = ({ children, className, sources, ...props }: FeatureCheckProps): JSX.Element => {
  const t = useTranslations("feature-catalogue.sources")

  const source = sources.includes(FEATURE_SOURCE.CLI) ? FEATURE_SOURCE.CLI : FEATURE_SOURCE.SITE

  return (
    <li className={cn("flex gap-3", className)} {...props}>
      <FeatureSourceIcon>
        <IconUse className={FEATURE_SOURCE_ICON_CLASSES[source]} symbolId={FEATURE_SOURCE_ICON_IDS[source]} />
      </FeatureSourceIcon>
      <div className="min-w-0">
        {children}
        <span className="sr-only">{t(source)}</span>
      </div>
    </li>
  )
}
