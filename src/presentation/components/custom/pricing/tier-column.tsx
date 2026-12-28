import type { JSX, PropsWithChildren } from "react"

import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { CLI } from "~/src/modules/_core/constants/cli"
import { PRICING } from "~/src/modules/_core/constants/pricing"
import type { License } from "~/src/modules/license/license.types"

import { HighlightContent } from "~/src/presentation/components/custom/highlight/highlight-content"
import { HighlightItem } from "~/src/presentation/components/custom/highlight/highlight-item"
import { Price } from "~/src/presentation/components/custom/pricing/price"
import { RegionalLabel } from "~/src/presentation/components/custom/pricing/regional-label"
import { TierFeatures } from "~/src/presentation/components/custom/pricing/tier-features"

export const TierColumn = ({ children, tier }: PropsWithChildren<{ readonly tier: License["select"]["tier"] }>): JSX.Element => {
  const t = useTranslations("components.custom.pricing")
  const isFeatured = tier === PRICING.FEATURED_TIER

  return (
    <HighlightItem
      className={cn(
        "border-border not-last:border-b @2xl:row-span-7 @2xl:grid @2xl:grid-rows-subgrid @2xl:not-last:border-r @2xl:not-last:border-b-0",
        {
          "bg-background": !isFeatured,
          "bg-card": isFeatured,
        },
      )}
      id={tier}
    >
      <HighlightContent className="flex h-full flex-col @2xl:row-span-7 @2xl:grid @2xl:grid-rows-subgrid">
        <div
          className={cn("h-10 items-center border-b border-border px-7 @2xl:flex @2xl:px-8", {
            "flex border-t-2 border-t-ring": isFeatured,
            hidden: !isFeatured,
          })}
        >
          {isFeatured && <span className="text-label text-ring uppercase">{t("recommended")}</span>}
        </div>

        <div className="flex flex-1 flex-col p-7 @2xl:row-span-6 @2xl:grid @2xl:grid-rows-subgrid @2xl:p-8">
          <h3 className="text-title text-foreground">{t(`tiers.${tier}.name`)}</h3>
          <p className="mt-1.5 text-body-sm text-pretty text-muted-foreground">{t(`tiers.${tier}.whoFor`)}</p>

          <p className="mt-7 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-price text-foreground tabular-nums">
              <Price tier={tier} />
            </span>{" "}
            <span className="text-spec text-muted-foreground">{t(`tiers.${tier}.period`)}</span> <RegionalLabel />
          </p>
          <p className="mt-3 text-body-sm text-pretty text-muted-foreground">{t(`tiers.${tier}.tagline`, CLI.GENERATION_VALUES)}</p>

          <div className="mt-7 @2xl:order-last @2xl:mt-auto @2xl:pt-12">{children}</div>

          <TierFeatures tier={tier} />
        </div>
      </HighlightContent>
    </HighlightItem>
  )
}
