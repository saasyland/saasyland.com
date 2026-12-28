import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { LOCAL_SERVER } from "~/src/modules/_core/constants/local-server"
import { TIME } from "~/src/modules/_core/constants/time"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { confirmationExpiry, createToken, newsletterUrl } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.utils"

import { ROUTES } from "~/src/routes"

const SAMPLE_SIZE = 50
const TOKEN = "e".repeat(NEWSLETTER_SUBSCRIBER.TOKEN_LENGTH)
const TOLERANCE_IN_MILLISECONDS = 1000

describe("the links and tokens of a subscriber", () => {
  it("returns lowercase hex of the length the column accepts", () => {
    const token = createToken()

    expect(token).toHaveLength(NEWSLETTER_SUBSCRIBER.TOKEN_LENGTH)
    expect(token).toMatch(/^[\da-f]+$/u)
  })

  it("does not repeat itself", () => {
    const tokens = new Set(Array.from({ length: SAMPLE_SIZE }, () => createToken()))

    expect(tokens.size).toBe(SAMPLE_SIZE)
  })

  it("expires a confirmation a day out", () => {
    const expiry = confirmationExpiry().getTime() - Date.now()

    expect(expiry).toBeCloseTo(
      NEWSLETTER_SUBSCRIBER.CONFIRMATION_WINDOW_IN_HOURS * TIME.MILLISECONDS_PER_HOUR,
      -Math.log10(TOLERANCE_IN_MILLISECONDS),
    )
  })

  it("points both token links at this deployment", () => {
    const options = { locale: I18N.DEFAULT_LOCALE, token: TOKEN }

    expect(newsletterUrl({ ...options, pathname: ROUTES.NEWSLETTER.CONFIRM })).toBe(
      `${LOCAL_SERVER.ORIGIN}${ROUTES.NEWSLETTER.CONFIRM}?token=${TOKEN}`,
    )
    expect(newsletterUrl({ ...options, pathname: ROUTES.NEWSLETTER.UNSUBSCRIBE })).toBe(
      `${LOCAL_SERVER.ORIGIN}${ROUTES.NEWSLETTER.UNSUBSCRIBE}?token=${TOKEN}`,
    )
  })

  it("keeps a subscriber in the language they signed up in", () => {
    expect(newsletterUrl({ locale: I18N.SUPPORTED_LOCALE.PL_PL, pathname: ROUTES.NEWSLETTER.CONFIRM, token: TOKEN })).toContain(
      `/pl-PL${ROUTES.NEWSLETTER.CONFIRM}`,
    )
    expect(newsletterUrl({ locale: I18N.SUPPORTED_LOCALE.PL_PL, pathname: ROUTES.NEWSLETTER.UNSUBSCRIBE, token: TOKEN })).toContain(
      `/pl-PL${ROUTES.NEWSLETTER.UNSUBSCRIBE}`,
    )
  })

  it.each(Object.entries(ENVIRONMENT.SITE_ORIGINS))(
    "keeps newsletter action links on their originating %s deployment: %s",
    (mode, origin) => {
      vi.stubEnv("MODE", mode)
      vi.mocked(getRequest).mockReturnValue(new Request(origin))
      const options = { locale: I18N.SUPPORTED_LOCALE.FR_FR, token: TOKEN }

      expect(newsletterUrl({ ...options, pathname: ROUTES.NEWSLETTER.CONFIRM })).toBe(
        `${origin}/fr-FR${ROUTES.NEWSLETTER.CONFIRM}?token=${TOKEN}`,
      )
      expect(newsletterUrl({ ...options, pathname: ROUTES.NEWSLETTER.UNSUBSCRIBE })).toBe(
        `${origin}/fr-FR${ROUTES.NEWSLETTER.UNSUBSCRIBE}?token=${TOKEN}`,
      )
    },
  )

  it("encodes tokens as a single query parameter", () => {
    const token = "a&next=https://example.test/#part"
    const url = new URL(newsletterUrl({ locale: I18N.SUPPORTED_LOCALE.EN_US, pathname: ROUTES.NEWSLETTER.CONFIRM, token }))

    expect(url.searchParams.get("token")).toBe(token)
    expect([...url.searchParams.keys()]).toStrictEqual(["token"])
    expect(url.hash).toBe("")
  })
})
