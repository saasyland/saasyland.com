import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { FEATURE_SOURCE, type FeatureSource } from "~/src/data/feature-catalogue"

import { cn } from "~/src/lib/cn"

import { Badge } from "~/src/presentation/components/shadcn/badge"

interface FeatureSourcesProps {
  readonly className?: string
  readonly sources: readonly FeatureSource[]
}

export const FeatureSources = ({ className, sources }: FeatureSourcesProps): JSX.Element => {
  const t = useTranslations("feature-catalogue.sources")

  return (
    <ul className={cn("flex flex-wrap gap-1.5", className)}>
      {sources.map((source) => (
        <li key={source}>
          <Badge variant={source === FEATURE_SOURCE.CLI ? "accent" : "neutral"}>{t(source)}</Badge>
        </li>
      ))}
    </ul>
  )
}
