import { renderToStaticMarkup } from "react-dom/server"

import {
  type Manifest,
  RouterContextProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  rootRouteId,
} from "@tanstack/react-router"
import { render } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { PRELOAD } from "~/src/modules/_core/constants/preload"

import { DocumentHead } from "~/src/presentation/components/custom/document/document-head"

import { ROUTES } from "~/src/routes"

const ENTRY = "/_build/index-NYoZ0-AK.js"
const NONCE = "0123456789abcdef0123456789abcdef"
const PAGE_TITLE = "SaaSy Land"
const MODULE_PRELOAD_TAG = /<link\b[^>]*\brel="modulepreload"[^>]*>/gu

const createPageRouter = async () => {
  const rootRoute = createRootRoute({
    head: () => ({ meta: [{ title: PAGE_TITLE }] }),
  })
  const pageRoute = createRoute({ getParentRoute: () => rootRoute, path: ROUTES.HOME })
  const manifest: Manifest = {
    routes: {
      [pageRoute.id]: { preloads: ["/_build/_landing-B1yvD2kQ.js", "/_build/cli-configurator-Dq0nXhSx.js"] },
      [rootRouteId]: {
        preloads: [ENTRY, "/_build/react-DlmbjZJV.js"],
        scripts: [{ attrs: { async: true, src: ENTRY, type: "module" } }],
      },
    },
  }
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [ROUTES.HOME] }),
    routeTree: rootRoute.addChildren([pageRoute]),
    ssr: { nonce: NONCE },
  })
  router.ssr = { manifest }
  await router.load()

  return router
}

describe(DocumentHead, () => {
  it("renders the page's head with its entry script hint alone, at low priority and with the response's nonce", async () => {
    const router = await createPageRouter()

    const html = renderToStaticMarkup(
      <RouterContextProvider router={router}>
        <DocumentHead />
      </RouterContextProvider>,
    )

    expect(Array.from(html.matchAll(MODULE_PRELOAD_TAG), ([tag]) => tag)).toStrictEqual([
      `<link rel="modulepreload" href="${ENTRY}" fetchPriority="low" nonce="${NONCE}"/>`,
    ])
    expect(html).toContain(`<title>${PAGE_TITLE}</title>`)
  })

  it("renders the same single hint in the browser, so hydration adds none of the hints the server left out", async () => {
    const router = await createPageRouter()

    render(
      <RouterContextProvider router={router}>
        <DocumentHead />
      </RouterContextProvider>,
    )

    expect(
      Array.from(document.querySelectorAll(`link[rel="${PRELOAD.MODULE_PRELOAD}"]`), (link) => link.getAttribute("href")),
    ).toStrictEqual([ENTRY])
  })
})
