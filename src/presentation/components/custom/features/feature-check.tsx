import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { FEATURE_SOURCE_ICON_ID } from "~/src/modules/_core/constants/element-ids"

import { FEATURE_SOURCE, type FeatureSource } from "~/src/data/feature-catalogue"

import { FeatureSourceIcon } from "~/src/presentation/components/custom/features/feature-source-icon"
import { IconUse } from "~/src/presentation/components/custom/icons/icon-use"

import { FEATURE_SOURCE_ICON_CLASSES } from "~/src/presentation/styles/classes/features"

interface FeatureCheckProps extends ComponentProps<"li"> {
  readonly sources: readonly FeatureSource[]
}

export const FeatureCheck = ({ children, className, sources, ...props }: FeatureCheckProps): JSX.Element => {
  const t = useTranslations("feature-catalogue.sources")

  const source = sources.includes(FEATURE_SOURCE.CLI) ? FEATURE_SOURCE.CLI : FEATURE_SOURCE.SITE

  return (
    <li className={cn("flex gap-3", className)} {...props}>
      <FeatureSourceIcon>
        <IconUse className={FEATURE_SOURCE_ICON_CLASSES[source]} symbolId={`${FEATURE_SOURCE_ICON_ID}-${source}`} />
      </FeatureSourceIcon>
      <div className="min-w-0">
        {children}
        <span className="sr-only">{t(source)}</span>
      </div>
    </li>
  )
}
