import { screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { SEO } from "~/src/modules/_core/constants/seo"

import { renderPage } from "~/src/lib/testing/render/page"

import messages from "~/messages/pl-PL/components.shadcn.sonner.json"
import { ROUTES } from "~/src/routes"

describe("the root route", () => {
  it.each([
    { mode: ENVIRONMENT.NAME.PRODUCTION, robots: SEO.ROBOTS.FULL_PREVIEWS },
    { mode: ENVIRONMENT.NAME.PREVIEW, robots: SEO.ROBOTS.NOINDEX_NOFOLLOW },
    { mode: ENVIRONMENT.NAME.TEST, robots: SEO.ROBOTS.NOINDEX_NOFOLLOW },
  ])("asks search engines for $robots in a $mode build", async ({ mode, robots }) => {
    vi.stubEnv("MODE", mode)

    await renderPage({ path: ROUTES.WITHDRAWAL })

    expect(document.querySelector("meta[name=robots]")).toHaveAttribute("content", robots)
  })

  it("names the notifications region in the page's language", async () => {
    await renderPage({ locale: I18N.SUPPORTED_LOCALE.PL_PL, path: ROUTES.WITHDRAWAL })

    await expect(screen.findByRole("region", { name: `${messages.label} alt+T` })).resolves.toBeInTheDocument()
  })
})
