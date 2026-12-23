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
import { DEV_STYLES_ATTR } from "@tanstack/router-core"
import { render } from "@testing-library/react"
import { beforeEach, expect, it, vi } from "vite-plus/test"

import { MODULE_PRELOAD } from "~/src/modules/_core/constants/preload"

import { headTagsHook, type useHeadTags } from "~/src/hooks/use-head-tags"

import { DocumentHead } from "~/src/presentation/components/custom/document-head"

import { ROUTES } from "~/src/routes"

const ENTRY = "/_build/index-NYoZ0-AK.js"
const NONCE = "0123456789abcdef0123456789abcdef"
const PAGE_TITLE = "SaaSy Land"
const MODULE_PRELOAD_TAG = /<link\b[^>]*\brel="modulepreload"[^>]*>/gu

const DEV_STYLESHEET = "/@tanstack-start/styles.css?routes=__root__"

const headTags = vi.hoisted(() => vi.fn<typeof useHeadTags>())

vi.mock(import("~/src/hooks/use-head-tags"), async (importOriginal) => ({ ...(await importOriginal()), useHeadTags: headTags }))

beforeEach(() => {
  headTags.mockImplementation(headTagsHook({ isDevelopment: true }))
})

const createPageRouter = async () => {
  const rootRoute = createRootRoute({
    head: () => ({ links: [{ [DEV_STYLES_ATTR]: true, href: DEV_STYLESHEET, rel: "stylesheet" }], meta: [{ title: PAGE_TITLE }] }),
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

  expect(Array.from(document.querySelectorAll(`link[rel="${MODULE_PRELOAD}"]`), (link) => link.getAttribute("href"))).toStrictEqual([ENTRY])
})

it("drops the development stylesheet that server rendering added once the page has hydrated, like TanStack Router's HeadContent", async () => {
  const router = await createPageRouter()
  document.head.insertAdjacentHTML("beforeend", `<link ${DEV_STYLES_ATTR} rel="stylesheet" href="${DEV_STYLESHEET}">`)

  render(
    <RouterContextProvider router={router}>
      <DocumentHead />
    </RouterContextProvider>,
  )

  expect(document.querySelectorAll(`link[${DEV_STYLES_ATTR}]`)).toHaveLength(0)
})

it("keeps the development stylesheet in the server-rendered head, which the browser drops once it hydrates", async () => {
  const router = await createPageRouter()

  const html = renderToStaticMarkup(
    <RouterContextProvider router={router}>
      <DocumentHead />
    </RouterContextProvider>,
  )

  expect(html).toContain(DEV_STYLESHEET)
})

it("keeps the development stylesheet out of the production build, which never renders one", async () => {
  headTags.mockImplementation(headTagsHook({ isDevelopment: false }))
  const router = await createPageRouter()

  const html = renderToStaticMarkup(
    <RouterContextProvider router={router}>
      <DocumentHead />
    </RouterContextProvider>,
  )

  expect(Array.from(html.matchAll(MODULE_PRELOAD_TAG), ([tag]) => tag)).toStrictEqual([
    `<link rel="modulepreload" href="${ENTRY}" fetchPriority="low" nonce="${NONCE}"/>`,
  ])
  expect(html).toContain(DEV_STYLESHEET)
})
