import { createMemoryHistory } from "@tanstack/react-router"
import { getRequest } from "@tanstack/react-start/server"
import { createTranslator } from "use-intl"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { starCountQuery } from "~/src/lib/github"
import { REPOSITORY_FACTS } from "~/src/lib/repository-facts"
import { buildTitle } from "~/src/lib/seo"

import openSourceMessages from "~/messages/en-US/pages.open-source.json"
import tanstackStartMessages from "~/messages/en-US/pages.tanstack-start.json"
import plOpenSourceMessages from "~/messages/pl-PL/pages.open-source.json"
import plTanstackStartMessages from "~/messages/pl-PL/pages.tanstack-start.json"
import { getRouter } from "~/src/router"
import { ROUTES } from "~/src/routes"

const STAR_COUNT = 4321

const fetchStarsMock = vi.hoisted(() => vi.fn<() => Promise<number>>())

vi.mock(import("~/src/lib/github"), async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, starCountQuery: { ...actual.starCountQuery, queryFn: fetchStarsMock } }
})

beforeEach(() => {
  fetchStarsMock.mockReset()
  fetchStarsMock.mockResolvedValue(STAR_COUNT)
})

const VALUES = { coverageThreshold: REPOSITORY_FACTS.coverageThreshold, languages: REPOSITORY_FACTS.languages }

const load = async (path: string) => {
  vi.mocked(getRequest).mockReturnValue(new Request(`http://127.0.0.1:3000${path}`))
  const router = getRouter()
  router.options.context.queryClient.setDefaultOptions({ queries: { retry: false } })
  router.update({ context: router.options.context, history: createMemoryHistory({ initialEntries: [path] }) })
  await router.load()
  return router
}

describe("product page loaders", () => {
  it.each([
    { locale: "en-US", messages: tanstackStartMessages, path: ROUTES.TANSTACK_START },
    { locale: "pl-PL", messages: plTanstackStartMessages, path: `/pl-PL${ROUTES.TANSTACK_START}` },
    { locale: "en-US", messages: openSourceMessages, path: ROUTES.OPEN_SOURCE },
    { locale: "pl-PL", messages: plOpenSourceMessages, path: `/pl-PL${ROUTES.OPEN_SOURCE}` },
  ] as const)("titles $path and describes it with the measured counts", async ({ locale, messages, path }) => {
    const router = await load(path)
    const match = router.state.matches.at(-1)
    const t = createTranslator({ locale, messages: messages.metadata })

    expect(match?.status).toBe("success")
    expect(match?.loaderData).toMatchObject({ metadata: { description: t("description", VALUES), title: messages.metadata.title } })
    expect(match?.meta).toContainEqual({ title: buildTitle({ locale, title: messages.metadata.title }) })
  })

  it("loads the star count with the open-source page, so the first HTML shows it", async () => {
    const router = await load(ROUTES.OPEN_SOURCE)

    expect(router.options.context.queryClient.getQueryData(starCountQuery.queryKey)).toBe(STAR_COUNT)
  })

  it("keeps the open-source page available when GitHub returns no star count", async () => {
    fetchStarsMock.mockRejectedValue(new Error("GitHub unavailable"))

    const router = await load(ROUTES.OPEN_SOURCE)

    expect(fetchStarsMock).toHaveBeenCalledOnce()
    expect(router.state.matches.at(-1)?.status).toBe("success")
  })
})
