import type { AnyRoute } from "@tanstack/react-router"
import { act, screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { matchableText, matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { pageNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { LANDING_PREVIEW } from "~/src/modules/_core/constants/landing-preview"

import { seedLanding } from "~/src/routes/__test__/data/blog-notes"

import { renderPage } from "~/src/lib/testing/render/page"

import messages from "~/messages/en-US/pages.landing.json"
import { getRouter } from "~/src/router"
import { ROUTES } from "~/src/routes"

const DRAFT_TITLE = "A draft headline"

const DRAFT_MESSAGE = {
  draft: {
    messages: [{ messages: { hero: { title: DRAFT_TITLE } }, namespace: NAMESPACES.PAGES.LANDING.INDEX }],
    sections: [{ kind: "gate" }, { kind: "retired" }, { kind: "hero" }],
  },
  type: LANDING_PREVIEW.MESSAGE.DRAFT,
}

const heroTitle = () => screen.getByRole("heading", { level: 1 })

const gateDescription = () => screen.getByText(messages.gate.description)

const renderPreview = () => renderPage({ account: { role: AUTH.ROLE.ADMIN }, path: ROUTES.PREVIEW.LANDING, seed: seedLanding })

const post = ({ data, origin = globalThis.location.origin }: { readonly data: object | string | null; readonly origin?: string }): void => {
  act(() => {
    globalThis.dispatchEvent(new MessageEvent("message", { data, origin }))
  })
}

describe("who opens the landing preview", () => {
  it.each([AUTH.ROLE.ADMIN, AUTH.ROLE.EDITOR])("opens it for the %s role, which may update pages", async (role) => {
    const { router } = await renderPage({ account: { role }, path: ROUTES.PREVIEW.LANDING, seed: seedLanding })

    expect(router.state.location.pathname).toBe(ROUTES.PREVIEW.LANDING)
    expect(gateDescription()).toBeVisible()
  })

  it("stops a customer before the preview or its data loads", async () => {
    const { router } = await renderPage({ account: { role: AUTH.ROLE.CUSTOMER }, path: ROUTES.PREVIEW.LANDING, seed: seedLanding })

    expect(router.state.location.pathname).toBe(ROUTES.APP.INDEX)
    expect(screen.queryByText(messages.gate.description)).toBeNull()
  })
})

describe("the landing preview", () => {
  it("shows the landing page as it is and tells the page that frames it that it is ready", async () => {
    const ready = vi.spyOn(globalThis.parent, "postMessage")

    await renderPreview()

    expect(matchedText(heroTitle().textContent)).toBe(
      matchableText({ message: messages.hero.title, values: { accent: (chunks) => chunks } }),
    )
    expect(gateDescription()).toBeVisible()
    expect(screen.getByRole("link", { name: "Featured" })).toHaveAttribute("href", "/blog/featured")
    expect(ready).toHaveBeenCalledWith({ type: LANDING_PREVIEW.MESSAGE.READY }, globalThis.location.origin)
  })

  it("ignores a draft from another origin and a message that is no draft", async () => {
    await renderPreview()

    post({ data: DRAFT_MESSAGE, origin: "https://example.com" })
    post({ data: { draft: { sections: "hero" }, type: LANDING_PREVIEW.MESSAGE.DRAFT } })
    post({ data: { type: LANDING_PREVIEW.MESSAGE.READY } })

    expect(heroTitle()).not.toHaveTextContent(DRAFT_TITLE)
    expect(gateDescription()).toBeVisible()
  })

  it("renders a draft from the site itself: its sections in its order, without a kind the registry lacks, and its copy", async () => {
    await renderPreview()

    post({ data: DRAFT_MESSAGE })

    expect(within(screen.getByRole("main")).getAllByRole("heading", { level: 2 })).toHaveLength(1)
    expect(heroTitle()).toHaveTextContent(DRAFT_TITLE)
    expect(gateDescription().compareDocumentPosition(heroTitle())).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })
})

describe("a route that only the browser renders", () => {
  it("names no texts in staticData, because the server would load them and the deployed Worker holds none of the landing page", () => {
    const routes: readonly AnyRoute[] = Object.values(getRouter().routesById)
    const pages = routes.map(({ options }) => options).filter(({ ssr }) => ssr === false)

    expect(pages).not.toHaveLength(0)
    expect(pageNamespaces(pages)).toStrictEqual(I18N.ROOT_NAMESPACES)
  })
})
