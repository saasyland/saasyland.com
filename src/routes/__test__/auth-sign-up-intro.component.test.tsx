import { screen } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LICENSE } from "~/src/modules/license/license.constants"

import { renderPage } from "~/src/lib/testing/render/page"

import pricingMessages from "~/messages/en-US/components.custom.pricing.json"
import signUpMessages from "~/messages/en-US/pages.auth.sign-up.json"
import plPricingMessages from "~/messages/pl-PL/components.custom.pricing.json"
import plSignUpMessages from "~/messages/pl-PL/pages.auth.sign-up.json"
import { ROUTES } from "~/src/routes"

const signUpPath = (redirect: string): string => `${ROUTES.AUTH.SIGN_UP}?${new URLSearchParams({ redirect }).toString()}`

describe("sign-up intro", () => {
  it("sums up the order in place of the description when the redirect carries a tier", async () => {
    await renderPage({ path: signUpPath(`${ROUTES.APP.INDEX}?tier=${LICENSE.TIER.COMPLETE}`) })

    expect(screen.getByRole("heading", { level: 2, name: new RegExp(`^${pricingMessages.tiers.complete.name}`, "u") })).toBeVisible()
    expect(screen.queryByText(signUpMessages.form.description)).not.toBeInTheDocument()
  })

  it.each([
    { label: "no redirect", path: ROUTES.AUTH.SIGN_UP },
    { label: "a redirect without a tier", path: signUpPath(ROUTES.APP.INDEX) },
    { label: "a redirect with an unknown tier", path: signUpPath(`${ROUTES.APP.INDEX}?tier=enterprise`) },
    {
      label: "a redirect to a page that sells no tier",
      path: signUpPath(`${ROUTES.APP.SETTINGS.INDEX}?tier=${LICENSE.TIER.COMPLETE}`),
    },
    { label: "an external redirect", path: signUpPath(`https://evil.example${ROUTES.APP.INDEX}?tier=${LICENSE.TIER.COMPLETE}`) },
  ])("keeps the description with $label", async ({ path }) => {
    await renderPage({ path })

    expect(screen.getByText(signUpMessages.form.description)).toBeVisible()
    expect(screen.queryByRole("heading", { level: 2 })).not.toBeInTheDocument()
  })

  it("sums up the order in the visitor's locale for a locale-prefixed redirect", async () => {
    await renderPage({ locale: I18N.SUPPORTED_LOCALE.PL_PL, path: signUpPath(`/pl-PL${ROUTES.APP.INDEX}?tier=${LICENSE.TIER.AGENCY}`) })

    expect(screen.getByRole("heading", { level: 2, name: new RegExp(`^${plPricingMessages.tiers.agency.name}`, "u") })).toBeVisible()
    expect(screen.queryByText(plSignUpMessages.form.description)).not.toBeInTheDocument()
  })
})
