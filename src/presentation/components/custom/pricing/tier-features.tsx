import { type JSX, type ReactNode, useId } from "react"

import { useTranslations } from "use-intl/react"

import { LICENSE_ACTIVATION_LIMITS, type LicenseTier } from "~/src/modules/license/license.constants"
import { tierFeatureStatuses, tierFeaturesWith } from "~/src/modules/license/license.features"

import { FEATURE_STATUS } from "~/src/data/navigation.constants"
import { TIER_FEATURE_VALUES } from "~/src/data/tier-feature-values"

import { TierFeature } from "~/src/presentation/components/custom/pricing/tier-feature"

const FEATURE_TAGS = { ...TIER_FEATURE_VALUES, code: (chunks: ReactNode) => <code className="font-mono text-foreground">{chunks}</code> }

export const TierFeatures = ({ tier }: { readonly tier: LicenseTier }): JSX.Element => {
  const t = useTranslations("components.custom.pricing")
  const id = useId()

  return (
    <div className="mt-7 space-y-6 border-t border-border pt-7">
      {tierFeatureStatuses(tier).map((status) => (
        <div key={status}>
          <p className="text-label text-muted-foreground uppercase" id={`${id}-${status}`}>
            {t(`status.${status}`)}
          </p>
          <ul aria-labelledby={`${id}-${status}`} className="mt-3 space-y-3">
            {tierFeaturesWith({ status, tier }).map((feature) => (
              <TierFeature key={feature.id} status={status}>
                {t.rich(`tiers.${tier}.features.${feature.id}`, FEATURE_TAGS)}
              </TierFeature>
            ))}
            {status === FEATURE_STATUS.AVAILABLE && (
              <TierFeature status={status}>{t("machines", { limit: LICENSE_ACTIVATION_LIMITS[tier] })}</TierFeature>
            )}
          </ul>
        </div>
      ))}
    </div>
  )
}
