import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { MILLISECONDS_PER_HOUR } from "~/src/modules/_core/constants/time"
import { CONFIRMATION_WINDOW_IN_HOURS, NEWSLETTER_TOKEN_LENGTH } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"

import { randomHex } from "~/src/lib/crypto/hex"
import { trustedRequestOrigin } from "~/src/lib/http/request-origin"

import { ROUTES } from "~/src/routes"

export const createToken = (): string => randomHex(NEWSLETTER_TOKEN_LENGTH)

export const confirmationExpiry = (): Date => new Date(Date.now() + CONFIRMATION_WINDOW_IN_HOURS * MILLISECONDS_PER_HOUR)

interface NewsletterTokenUrlOptions {
  readonly locale: SupportedLocale
  readonly token: string
}

const newsletterTokenUrl = ({ locale, pathname, token }: NewsletterTokenUrlOptions & { readonly pathname: string }): string => {
  const url = new URL(localizePathname({ locale, pathname }), trustedRequestOrigin())
  url.searchParams.set("token", token)

  return url.toString()
}

export const confirmationUrl = (options: NewsletterTokenUrlOptions): string =>
  newsletterTokenUrl({ ...options, pathname: ROUTES.NEWSLETTER.CONFIRM })

export const unsubscribeUrl = (options: NewsletterTokenUrlOptions): string =>
  newsletterTokenUrl({ ...options, pathname: ROUTES.NEWSLETTER.UNSUBSCRIBE })
