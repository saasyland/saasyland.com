import { Link, useRouter } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { NOFOLLOW } from "~/src/modules/_core/constants/seo"

import { cn } from "~/src/lib/cn"

import type { TierAction } from "~/src/presentation/components/custom/pricing"

import { ROUTES } from "~/src/routes"

export const TierSignUpLink: TierAction = ({ featured, tier }) => {
  const t = useTranslations("components.custom.pricing")
  const router = useRouter()

  const { publicHref: redirect } = router.buildLocation({ search: { tier }, to: ROUTES.APP.INDEX })

  return (
    <Link
      className={cn(
        "inline-flex h-11 w-full items-center justify-center rounded-md px-5 text-body-sm font-semibold transition-[background-color,border-color,translate] duration-200 ease-exp focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring active:translate-y-px",
        {
          "bg-primary text-primary-foreground hover:bg-primary/88": featured,
          "border border-border text-foreground hover:bg-muted": !featured,
        },
      )}
      rel={NOFOLLOW}
      search={{ redirect }}
      to={ROUTES.AUTH.SIGN_UP}
    >
      {t(`tiers.${tier}.cta`)}
    </Link>
  )
}
