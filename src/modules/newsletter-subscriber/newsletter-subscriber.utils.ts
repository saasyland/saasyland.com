import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { TIME } from "~/src/modules/_core/constants/time"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"

import { randomHex } from "~/src/lib/crypto/hex"
import { trustedRequestOrigin } from "~/src/lib/http/request-origin"

export const createToken = (): string => randomHex(NEWSLETTER_SUBSCRIBER.TOKEN_LENGTH)

export const confirmationExpiry = (): Date =>
  new Date(Date.now() + NEWSLETTER_SUBSCRIBER.CONFIRMATION_WINDOW_IN_HOURS * TIME.MILLISECONDS_PER_HOUR)

export const newsletterUrl = ({
  locale,
  pathname,
  token,
}: {
  readonly locale: I18n["locale"]
  readonly pathname: string
  readonly token: string
}): string => {
  const url = new URL(localizePathname({ locale, pathname }), trustedRequestOrigin())
  url.searchParams.set("token", token)

  return url.toString()
}
