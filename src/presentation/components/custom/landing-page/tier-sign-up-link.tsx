import type { JSX } from "react"

import { Link, useRouter } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { PRICING } from "~/src/modules/_core/constants/pricing"
import { SEO } from "~/src/modules/_core/constants/seo"
import type { License } from "~/src/modules/license/license.types"

import { ROUTES } from "~/src/routes"

export const TierSignUpLink = ({ tier }: { readonly tier: License["select"]["tier"] }): JSX.Element => {
  const t = useTranslations("components.custom.pricing")
  const router = useRouter()

  const isFeatured = tier === PRICING.FEATURED_TIER

  const checkout = router.buildLocation({ search: { tier }, to: ROUTES.APP.INDEX })

  return (
    <Link
      className={cn(
        "inline-flex h-11 w-full items-center justify-center rounded-md px-5 text-body-sm font-semibold transition-[background-color,border-color,translate] duration-200 ease-exp focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring active:translate-y-px",
        {
          "bg-primary text-primary-foreground hover:bg-primary/88": isFeatured,
          "border border-border text-foreground hover:bg-muted": !isFeatured,
        },
      )}
      rel={SEO.NOFOLLOW}
      search={{ redirect: checkout.publicHref }}
      to={ROUTES.AUTH.SIGN_UP}
    >
      {t(`tiers.${tier}.cta`)}
    </Link>
  )
}
