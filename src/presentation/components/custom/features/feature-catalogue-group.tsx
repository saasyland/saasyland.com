import type { JSX } from "react"

import { ArrowRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { FEATURE } from "~/src/modules/_core/constants/feature"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import type { FeatureCatalogue } from "~/src/modules/_core/types/feature-catalogue"

import { FeatureCheck } from "~/src/presentation/components/custom/features/feature-check"
import { FeatureNotOpen } from "~/src/presentation/components/custom/features/feature-not-open"
import { RouterLink } from "~/src/presentation/components/custom/navigation/router-link"

export const FeatureCatalogueGroup = ({ group }: { readonly group: FeatureCatalogue["group"] }): JSX.Element => {
  const t = useTranslations()

  const values = { ...REPOSITORY_FACTS, withdrawal: t("navigation.license.footer.withdrawal") }

  return (
    <section aria-labelledby={`${FEATURE.GROUP_ANCHOR_PREFIX}${group.id}`} className="grid gap-x-16 gap-y-8 lg:grid-cols-[16rem_1fr]">
      <h2
        className="text-headline-support text-balance text-foreground lg:sticky lg:top-24 lg:self-start"
        id={`${FEATURE.GROUP_ANCHOR_PREFIX}${group.id}`}
      >
        {t(`feature-catalogue.groups.${group.id}.title`)}
      </h2>
      <ul className="grid gap-x-10 gap-y-7 rounded-lg border border-border bg-card p-6 md:grid-cols-2 md:p-8">
        {group.features.map((feature) => (
          <FeatureCheck className="text-body" key={feature.id} sources={feature.sources}>
            <h3 className="text-body font-medium text-balance text-foreground">
              <RouterLink
                className="group rounded-sm outline-none hover:underline hover:underline-offset-4 data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring data-focus-visible:outline-solid"
                to={feature.docs}
              >
                {t(`feature-catalogue.groups.${group.id}.features.${feature.id}`, REPOSITORY_FACTS)}
                <ArrowRight
                  aria-hidden
                  className="ml-1.5 inline-block size-3.5 align-[-0.125em] text-muted-foreground transition-transform duration-200 ease-exp group-hover:translate-x-0.5 motion-reduce:transition-none"
                  strokeWidth={2}
                />
              </RouterLink>
              <FeatureNotOpen status={feature.status} />
            </h3>
            <p className="mt-1.5 text-body-sm text-pretty text-muted-foreground">{t(`pages.features.features.${feature.id}`, values)}</p>
          </FeatureCheck>
        ))}
      </ul>
    </section>
  )
}
