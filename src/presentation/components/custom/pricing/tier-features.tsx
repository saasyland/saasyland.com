import { type JSX, type ReactNode, useId } from "react"

import { useTranslations } from "use-intl/react"

import { TIER_FEATURE_VALUES } from "~/src/modules/_core/constants/tier-feature-values"
import { isAvailable } from "~/src/modules/_core/utils/feature"
import { LICENSE } from "~/src/modules/license/license.constants"
import { tierFeatureStatuses, tierFeaturesWith } from "~/src/modules/license/license.pricing"
import type { License } from "~/src/modules/license/license.types"

import { TierFeature } from "~/src/presentation/components/custom/pricing/tier-feature"

const FEATURE_TAGS = { ...TIER_FEATURE_VALUES, code: (chunks: ReactNode) => <code className="font-mono text-foreground">{chunks}</code> }

export const TierFeatures = ({ tier }: { readonly tier: License["select"]["tier"] }): JSX.Element => {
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
            {isAvailable(status) && <TierFeature status={status}>{t("machines", { limit: LICENSE.ACTIVATION_LIMITS[tier] })}</TierFeature>}
          </ul>
        </div>
      ))}
    </div>
  )
}
