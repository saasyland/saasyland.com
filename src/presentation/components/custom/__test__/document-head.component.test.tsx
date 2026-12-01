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
import { expect, it } from "vite-plus/test"

import { MODULE_PRELOAD } from "~/src/lib/module-preloads"

import { DocumentHead } from "~/src/presentation/components/custom/document-head"

import { ROUTES } from "~/src/routes"

const ENTRY = "/assets/index-NYoZ0-AK.js"
const NONCE = "0123456789abcdef0123456789abcdef"
const PAGE_TITLE = "Courses"
const MODULE_PRELOAD_TAG = /<link\b[^>]*\brel="modulepreload"[^>]*>/gu

const createCoursesRouter = async () => {
  const rootRoute = createRootRoute({ head: () => ({ meta: [{ title: PAGE_TITLE }] }) })
  const coursesRoute = createRoute({ getParentRoute: () => rootRoute, path: ROUTES.COURSES })
  const manifest: Manifest = {
    routes: {
      [coursesRoute.id]: { preloads: ["/assets/courses-B1yvD2kQ.js", "/assets/data-grid-Dq0nXhSx.js"] },
      [rootRouteId]: {
        preloads: [ENTRY, "/assets/react-DlmbjZJV.js"],
        scripts: [{ attrs: { async: true, src: ENTRY, type: "module" } }],
      },
    },
  }
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [ROUTES.COURSES] }),
    routeTree: rootRoute.addChildren([coursesRoute]),
    ssr: { nonce: NONCE },
  })
  router.ssr = { manifest }
  await router.load()

  return router
}

it("renders the page's head with its entry script hint alone, at low priority and with the response's nonce", async () => {
  const router = await createCoursesRouter()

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
  const router = await createCoursesRouter()

  render(
    <RouterContextProvider router={router}>
      <DocumentHead />
    </RouterContextProvider>,
  )

  expect(Array.from(document.querySelectorAll(`link[rel="${MODULE_PRELOAD}"]`), (link) => link.getAttribute("href"))).toStrictEqual([ENTRY])
})
