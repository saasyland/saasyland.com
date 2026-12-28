import type { ComponentProps, JSX } from "react"

import { Check } from "lucide-react"
import { CheckboxButton, CheckboxField } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { chooseRegionalPricing } from "~/src/modules/license/license.pricing"

import { useRegionalPricingDeclined } from "~/src/hooks/license/use-regional-pricing-declined"

import { RegionName } from "~/src/presentation/components/custom/pricing/region-name"
import { RegionalCopy } from "~/src/presentation/components/custom/pricing/regional-copy"
import { RegionalDiscount } from "~/src/presentation/components/custom/pricing/regional-discount"

const REGIONAL_TAGS = { percent: () => <RegionalDiscount />, region: () => <RegionName /> }

export const RegionalPricing = ({ className }: Pick<ComponentProps<"div">, "className">): JSX.Element => {
  const t = useTranslations("components.custom.pricing")
  const isDeclined = useRegionalPricingDeclined()

  return (
    <CheckboxField
      className={cn("ppp-offer pointer-events-none sticky z-20 mb-4 justify-end", className)}
      isSelected={!isDeclined}
      onChange={chooseRegionalPricing}
    >
      <CheckboxButton className="group pointer-events-auto flex w-full cursor-pointer items-start gap-3 rounded-lg border border-ring/35 bg-[color-mix(in_oklab,var(--ring)_8%,var(--background))] px-4 py-3 shadow-lg shadow-background/60 sm:w-fit">
        <span className="relative mt-0.75 flex size-4 shrink-0 rounded-sm border border-input bg-background transition-colors group-has-checked:border-primary group-has-checked:bg-primary group-data-focus-visible:outline-2 group-data-focus-visible:outline-offset-2 group-data-focus-visible:outline-ring">
          <Check
            aria-hidden
            className="pointer-events-none absolute inset-0 m-auto size-3.5 text-primary-foreground opacity-0 group-has-checked:opacity-100"
            strokeWidth={3}
          />
        </span>
        <span className="text-body-sm text-pretty text-foreground">
          <RegionalCopy>{t.rich("regional.offer", REGIONAL_TAGS)}</RegionalCopy>
        </span>
      </CheckboxButton>
    </CheckboxField>
  )
}
