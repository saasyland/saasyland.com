import { getRequest } from "@tanstack/react-start/server"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { SITE_ORIGINS } from "~/src/modules/_core/constants/api"
import { LOCAL_SERVER_ORIGIN } from "~/src/modules/_core/constants/local-server"
import { MILLISECONDS_PER_HOUR } from "~/src/modules/_core/constants/time"
import { CONFIRMATION_WINDOW_IN_HOURS, NEWSLETTER_TOKEN_LENGTH } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import {
  confirmationExpiry,
  confirmationUrl,
  createToken,
  unsubscribeUrl,
} from "~/src/modules/newsletter-subscriber/newsletter-subscriber.utils"

import { ROUTES } from "~/src/routes"

const SAMPLE_SIZE = 50
const TOKEN = "e".repeat(NEWSLETTER_TOKEN_LENGTH)
const TOLERANCE_IN_MILLISECONDS = 1000

describe("newsletter-subscriber.utils", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("returns lowercase hex of the length the column accepts", () => {
    const token = createToken()

    expect(token).toHaveLength(NEWSLETTER_TOKEN_LENGTH)
    expect(token).toMatch(/^[\da-f]+$/u)
  })

  it("does not repeat itself", () => {
    const tokens = new Set(Array.from({ length: SAMPLE_SIZE }, () => createToken()))

    expect(tokens.size).toBe(SAMPLE_SIZE)
  })

  it("expires a confirmation a day out", () => {
    const expiry = confirmationExpiry().getTime() - Date.now()

    expect(expiry).toBeCloseTo(CONFIRMATION_WINDOW_IN_HOURS * MILLISECONDS_PER_HOUR, -Math.log10(TOLERANCE_IN_MILLISECONDS))
  })

  it("points both token links at this deployment", () => {
    const options = { locale: I18N.DEFAULT_LOCALE, token: TOKEN }

    expect(confirmationUrl(options)).toBe(`${LOCAL_SERVER_ORIGIN}${ROUTES.NEWSLETTER.CONFIRM}?token=${TOKEN}`)
    expect(unsubscribeUrl(options)).toBe(`${LOCAL_SERVER_ORIGIN}${ROUTES.NEWSLETTER.UNSUBSCRIBE}?token=${TOKEN}`)
  })

  it("keeps a subscriber in the language they signed up in", () => {
    expect(confirmationUrl({ locale: "pl-PL", token: TOKEN })).toContain(`/pl-PL${ROUTES.NEWSLETTER.CONFIRM}`)
    expect(unsubscribeUrl({ locale: "pl-PL", token: TOKEN })).toContain(`/pl-PL${ROUTES.NEWSLETTER.UNSUBSCRIBE}`)
  })

  it.each(Object.entries(SITE_ORIGINS))("keeps newsletter action links on their originating %s deployment: %s", (mode, origin) => {
    vi.stubEnv("MODE", mode)
    vi.mocked(getRequest).mockReturnValue(new Request(origin))
    const options = { locale: "fr-FR" as const, token: TOKEN }

    expect(confirmationUrl(options)).toBe(`${origin}/fr-FR${ROUTES.NEWSLETTER.CONFIRM}?token=${TOKEN}`)
    expect(unsubscribeUrl(options)).toBe(`${origin}/fr-FR${ROUTES.NEWSLETTER.UNSUBSCRIBE}?token=${TOKEN}`)
  })

  it("encodes tokens as a single query parameter", () => {
    const token = "a&next=https://example.test/#part"
    const url = new URL(confirmationUrl({ locale: "en-US", token }))

    expect(url.searchParams.get("token")).toBe(token)
    expect([...url.searchParams.keys()]).toStrictEqual(["token"])
    expect(url.hash).toBe("")
  })
})
