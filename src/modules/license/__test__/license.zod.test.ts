import { describe, expect, it } from "vite-plus/test"

import { LICENSE } from "~/src/modules/license/license.constants"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"

import { ROUTES } from "~/src/routes"

const tierHref = ({ path, tier }: { readonly path: string; readonly tier: string }): string =>
  `${path}?${new URLSearchParams({ tier }).toString()}`

describe("the tier a sign-up redirect carries", () => {
  it.each(LICENSE.TIERS)("reads %s from a redirect to the customer app", (tier) => {
    expect(licenseZodSchemas.redirectTier.parse(tierHref({ path: ROUTES.APP.INDEX, tier }))).toBe(tier)
  })

  it.each([
    ["the licence page", tierHref({ path: ROUTES.APP.LICENSE, tier: LICENSE.TIER.CORE }), LICENSE.TIER.CORE],
    ["a locale-prefixed app", tierHref({ path: `/pl-PL${ROUTES.APP.INDEX}`, tier: LICENSE.TIER.AGENCY }), LICENSE.TIER.AGENCY],
    [
      "a locale-prefixed licence page",
      tierHref({ path: `/ja-JP${ROUTES.APP.LICENSE}`, tier: LICENSE.TIER.COMPLETE }),
      LICENSE.TIER.COMPLETE,
    ],
    [
      "a redirect with other params",
      `${tierHref({ path: ROUTES.APP.INDEX, tier: LICENSE.TIER.COMPLETE })}&source=pricing#offer`,
      LICENSE.TIER.COMPLETE,
    ],
  ])("reads the tier from %s", (_label, redirect, tier) => {
    expect(licenseZodSchemas.redirectTier.parse(redirect)).toBe(tier)
  })

  it.each([
    ["no redirect", undefined],
    ["a redirect without a tier", ROUTES.APP.INDEX],
    ["an empty tier", tierHref({ path: ROUTES.APP.INDEX, tier: "" })],
    ["an unknown tier", tierHref({ path: ROUTES.APP.INDEX, tier: "enterprise" })],
    ["a tier in another case", tierHref({ path: ROUTES.APP.INDEX, tier: LICENSE.TIER.COMPLETE.toUpperCase() })],
    ["a page that does not sell a tier", tierHref({ path: ROUTES.APP.SETTINGS.INDEX, tier: LICENSE.TIER.COMPLETE })],
    ["an unsupported locale prefix", tierHref({ path: `/xx-XX${ROUTES.APP.INDEX}`, tier: LICENSE.TIER.COMPLETE })],
    ["a relative path", tierHref({ path: ROUTES.APP.INDEX.slice(1), tier: LICENSE.TIER.COMPLETE })],
    ["a protocol-relative URL", tierHref({ path: `//evil.example${ROUTES.APP.INDEX}`, tier: LICENSE.TIER.COMPLETE })],
    ["an absolute URL", tierHref({ path: `https://evil.example${ROUTES.APP.INDEX}`, tier: LICENSE.TIER.COMPLETE })],
  ])("finds no tier in %s", (_label, redirect) => {
    expect(licenseZodSchemas.redirectTier.safeParse(redirect).success).toBe(false)
  })
})
