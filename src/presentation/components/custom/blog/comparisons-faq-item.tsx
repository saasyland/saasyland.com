import type { JSX, ReactNode } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { FaqItem } from "~/src/presentation/components/custom/landing-page/components/faq-item"

import { ROUTES } from "~/src/routes"

const FAQ_ID = "compare"

export const COMPARISON_FAQ_POSTS = {
  auth: "better-auth-vs-clerk-vs-authjs",
  betterTStack: "better-t-stack-vs-saas-starter-kit",
  boilerplates: "best-saas-boilerplates-and-starter-kits",
  framework: "tanstack-start-vs-nextjs-for-saas",
  hosting: "vercel-vs-cloudflare",
  kits: "best-tanstack-start-saas-starter-kits",
  makerkit: "makerkit-alternative-for-engineers",
  openSaas: "saasy-land-vs-open-saas",
  payments: "polar-vs-stripe-vs-lemon-squeezy",
  shipfast: "shipfast-alternative-for-engineers",
  supastarter: "supastarter-alternative",
} as const

const LINK_CLASSES =
  "rounded-sm text-foreground underline decoration-border underline-offset-4 transition-colors duration-200 ease-exp hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

export const ComparisonsFaqItem = (): JSX.Element => {
  const t = useTranslations("pages.landing.faq.content.items.compare")
  const locale = getCurrentLocale()

  const links = Object.fromEntries(
    Object.entries(COMPARISON_FAQ_POSTS).map(([tag, slug]) => [
      tag,
      (chunks: ReactNode) => (
        <Link className={LINK_CLASSES} to={localizePathname({ locale, pathname: `${ROUTES.BLOG.INDEX}/${slug}` })}>
          {chunks}
        </Link>
      ),
    ]),
  )

  return <FaqItem answer={t.rich("answer", links)} id={FAQ_ID} question={t("question")} />
}
