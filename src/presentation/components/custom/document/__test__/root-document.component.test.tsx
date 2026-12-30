import { renderToStaticMarkup } from "react-dom/server"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { RouterContextProvider, createMemoryHistory, createRoute, createRouter, rootRouteId } from "@tanstack/react-router"
import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { SEO } from "~/src/modules/_core/constants/seo"
import { SITE_ICONS } from "~/src/modules/_core/constants/site-icons"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"

import { Route as RootRoute } from "~/src/routes/__root"

import { pageLeavingScript } from "~/src/lib/browser/page-leaving"
import { present } from "~/src/lib/testing/lib/present"

import { RootDocument } from "~/src/presentation/components/custom/document/root-document"

import { ROUTES } from "~/src/routes"

const DEPENDENCY = "/_build/react-DlmbjZJV.js"
const ENTRY = "/_build/index-NYoZ0-AK.js"
const MODULE_PRELOAD = /<link rel="modulepreload" href="(?<href>[^"]+)"/gu
const NONCE = "0123456789abcdef0123456789abcdef"

const createDocumentRouter = () => {
  const home = createRoute({ getParentRoute: () => RootRoute, path: ROUTES.HOME })

  return createRouter({
    context: { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) },
    history: createMemoryHistory({ initialEntries: [ROUTES.HOME] }),
    routeTree: RootRoute.addChildren([home]),
  })
}

const renderDocument = async (router: ReturnType<typeof createDocumentRouter>): Promise<string> => {
  const { queryClient } = router.options.context
  await router.load()
  await preloadNamespaces({ locale: I18N.SUPPORTED_LOCALE.EN_US, namespaces: I18N.ROOT_NAMESPACES, queryClient })

  return renderToStaticMarkup(
    <QueryClientProvider client={queryClient}>
      <RouterContextProvider router={router}>
        <RootDocument>
          <p>Application content</p>
        </RootDocument>
      </RouterContextProvider>
    </QueryClientProvider>,
  )
}

describe(RootDocument, () => {
  it("includes a themed, accessible document shell and keeps production pages indexable", async () => {
    vi.stubEnv("MODE", ENVIRONMENT.NAME.PRODUCTION)
    const router = createDocumentRouter()
    const html = await renderDocument(router)

    expect(router.state.matches[0]?.meta).not.toContainEqual({ content: SEO.ROBOTS.NOINDEX_NOFOLLOW, name: "robots" })
    expect(html).toContain('<html lang="en-US" dir="ltr"')
    expect(html).toContain("Application content")
    expect(html).toContain("localStorage")
    expect(html).toContain('name="viewport"')

    const alternateLocales = [...html.matchAll(/<meta content="(?<locale>[^"]+)" property="og:locale:alternate"\/>/gu)].map(
      (match) => match.groups?.["locale"],
    )

    expect(alternateLocales).toStrictEqual(["de_DE", "es_ES", "fr_FR", "it_IT", "ja_JP", "pl_PL", "pt_BR", "uk_UA"])

    const themeColors = [...html.matchAll(/<meta content="(?<color>[^"]+)" media="(?<media>[^"]+)" name="theme-color"\/>/gu)].map(
      ({ groups }) => ({
        content: groups?.["color"],
        media: groups?.["media"],
        name: "theme-color",
      }),
    )

    expect(themeColors).toStrictEqual(SITE_ICONS.THEME_COLOR_META)
  })

  it.each([
    { build: "the development server, whose head TanStack Router renders", hints: [ENTRY, DEPENDENCY], isDevelopment: true },
    { build: "the build, which hints at its entry script alone", hints: [ENTRY], isDevelopment: false },
  ])("hints at the scripts of $build", async ({ hints, isDevelopment }) => {
    vi.stubEnv("DEV", isDevelopment)
    const router = createDocumentRouter()
    router.ssr = {
      manifest: {
        routes: {
          [rootRouteId]: { preloads: [ENTRY, DEPENDENCY], scripts: [{ attrs: { async: true, src: ENTRY, type: "module" } }] },
        },
      },
    }
    const html = await renderDocument(router)

    expect(Array.from(html.matchAll(MODULE_PRELOAD), ({ groups }) => groups?.["href"])).toStrictEqual(hints)
  })

  it("gives the theme script the nonce of a page the Worker renders, so the page's policy lets it run", async () => {
    const router = createDocumentRouter()
    Object.assign(router.options, { ssr: { nonce: NONCE } })

    await expect(renderDocument(router)).resolves.toMatch(new RegExp(`<script nonce="${NONCE}">[^<]*localStorage`, "u"))
  })

  it.each([
    { build: "the Worker's build", recoveries: 1, ssr: true, written: true },
    { build: "the browser's build, which never renders it", recoveries: 0, ssr: false, written: false },
  ])(
    "starts the head with the script that tracks a visitor leaving, then the one that recovers a missing build file, in $build",
    async ({ recoveries, ssr, written }) => {
      vi.stubEnv("SSR", ssr)
      const router = createDocumentRouter()
      Object.assign(router, { isServer: true })
      Object.assign(router.options, { ssr: { nonce: NONCE } })
      const html = await renderDocument(router)
      const scripts = [...html.matchAll(new RegExp(`<script nonce="${NONCE}">(?<script>[^<]*)</script>`, "gu"))].map((match) =>
        present(match.groups?.["script"]),
      )

      expect(scripts.filter((script) => script.includes(STATIC_FILES.MISSING_FILE_RECOVERY.keyPrefix))).toHaveLength(recoveries)

      const [leaving, recovery] = scripts

      expect(leaving?.startsWith(pageLeavingScript())).toBe(written)
      expect(recovery?.includes(STATIC_FILES.MISSING_FILE_RECOVERY.keyPrefix)).toBe(written)
    },
  )
})
