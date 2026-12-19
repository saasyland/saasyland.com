import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { EMAIL_LINK_LIFETIME_HOURS } from "~/src/integrations/better-auth/auth.constants"

import { VERIFY_EMAIL_STATUS } from "~/src/modules/verification/verification.constants"

import { useVerifyEmailState } from "~/src/hooks/use-verify-email-state"

import { ADDRESS_TAGS } from "~/src/presentation/components/custom/address-tags"

const DESCRIPTION_CLASS = "mt-3 text-body text-pretty text-muted-foreground"

export const VerifyEmailDescription = (): JSX.Element => {
  const t = useTranslations("pages.auth.verify-email")

  const { address, resentOnSignIn, status } = useVerifyEmailState()

  const hours = EMAIL_LINK_LIFETIME_HOURS

  if (status === VERIFY_EMAIL_STATUS.CONFIRMED) {
    return <p className={DESCRIPTION_CLASS}>{t("confirmed.description")}</p>
  }

  if (address === undefined) {
    return <p className={DESCRIPTION_CLASS}>{t(`${status}.askEmail`, { hours })}</p>
  }

  if (resentOnSignIn) {
    return <p className={DESCRIPTION_CLASS}>{t.rich("pending.unverified", { ...ADDRESS_TAGS, email: address, hours })}</p>
  }

  return <p className={DESCRIPTION_CLASS}>{t.rich(`${status}.description`, { ...ADDRESS_TAGS, email: address, hours })}</p>
}
