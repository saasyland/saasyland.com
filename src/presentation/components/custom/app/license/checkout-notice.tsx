import type { JSX, ReactNode } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { isPolarCheckoutTranslated } from "~/src/integrations/polar/polar.utils"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"

import { INLINE_LINK_CLASS } from "~/src/presentation/styles/classes/links"

import { ROUTES } from "~/src/routes"

const REFUND_VALUES = { days: REFUND_TERMS.WITHDRAWAL_DAYS }

const LEGAL_TAGS = {
  ...REFUND_VALUES,

  licence: (chunks: ReactNode) => (
    <Link className={INLINE_LINK_CLASS} to={ROUTES.LICENCE}>
      {chunks}
    </Link>
  ),

  refunds: (chunks: ReactNode) => (
    <Link className={INLINE_LINK_CLASS} to={ROUTES.REFUNDS}>
      {chunks}
    </Link>
  ),

  terms: (chunks: ReactNode) => (
    <Link className={INLINE_LINK_CLASS} to={ROUTES.TERMS}>
      {chunks}
    </Link>
  ),
}

export const CheckoutNotice = (): JSX.Element => {
  const t = useTranslations("pages.license.buy.notice")

  return (
    <div className="flex max-w-[72ch] flex-col gap-1.5 text-spec leading-relaxed text-pretty text-muted-foreground">
      <p>
        {t("consent", REFUND_VALUES)}
        {!isPolarCheckoutTranslated(getCurrentLocale()) && ` ${t("english")}`}
      </p>
      <p>{t.rich("refund", LEGAL_TAGS)}</p>
      <p>{t.rich("agreement", LEGAL_TAGS)}</p>
    </div>
  )
}
