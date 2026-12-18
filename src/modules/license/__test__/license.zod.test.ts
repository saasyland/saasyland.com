import { describe, expect, it } from "vite-plus/test"

import { LICENSE_TIER, LICENSE_TIERS } from "~/src/modules/license/license.constants"
import { redirectTierSchema } from "~/src/modules/license/license.zod"

import { ROUTES } from "~/src/routes"

const tierHref = ({ path, tier }: { readonly path: string; readonly tier: string }): string =>
  `${path}?${new URLSearchParams({ tier }).toString()}`

describe("the tier a sign-up redirect carries", () => {
  it.each(LICENSE_TIERS)("reads %s from a redirect to the customer app", (tier) => {
    expect(redirectTierSchema.parse(tierHref({ path: ROUTES.APP.INDEX, tier }))).toBe(tier)
  })

  it.each([
    ["the licence page", tierHref({ path: ROUTES.APP.LICENSE, tier: LICENSE_TIER.CORE }), LICENSE_TIER.CORE],
    ["a locale-prefixed app", tierHref({ path: `/pl-PL${ROUTES.APP.INDEX}`, tier: LICENSE_TIER.AGENCY }), LICENSE_TIER.AGENCY],
    [
      "a locale-prefixed licence page",
      tierHref({ path: `/ja-JP${ROUTES.APP.LICENSE}`, tier: LICENSE_TIER.COMPLETE }),
      LICENSE_TIER.COMPLETE,
    ],
    [
      "a redirect with other params",
      `${tierHref({ path: ROUTES.APP.INDEX, tier: LICENSE_TIER.COMPLETE })}&source=pricing#offer`,
      LICENSE_TIER.COMPLETE,
    ],
  ])("reads the tier from %s", (_label, redirect, tier) => {
    expect(redirectTierSchema.parse(redirect)).toBe(tier)
  })

  it.each([
    ["no redirect", undefined],
    ["a redirect without a tier", ROUTES.APP.INDEX],
    ["an empty tier", tierHref({ path: ROUTES.APP.INDEX, tier: "" })],
    ["an unknown tier", tierHref({ path: ROUTES.APP.INDEX, tier: "enterprise" })],
    ["a tier in another case", tierHref({ path: ROUTES.APP.INDEX, tier: LICENSE_TIER.COMPLETE.toUpperCase() })],
    ["a page that does not sell a tier", tierHref({ path: ROUTES.APP.SETTINGS.INDEX, tier: LICENSE_TIER.COMPLETE })],
    ["an unsupported locale prefix", tierHref({ path: `/xx-XX${ROUTES.APP.INDEX}`, tier: LICENSE_TIER.COMPLETE })],
    ["a relative path", tierHref({ path: ROUTES.APP.INDEX.slice(1), tier: LICENSE_TIER.COMPLETE })],
    ["a protocol-relative URL", tierHref({ path: `//evil.example${ROUTES.APP.INDEX}`, tier: LICENSE_TIER.COMPLETE })],
    ["an absolute URL", tierHref({ path: `https://evil.example${ROUTES.APP.INDEX}`, tier: LICENSE_TIER.COMPLETE })],
  ])("finds no tier in %s", (_label, redirect) => {
    expect(redirectTierSchema.safeParse(redirect).success).toBe(false)
  })
})
