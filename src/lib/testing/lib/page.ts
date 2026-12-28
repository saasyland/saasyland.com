import { type QueryClient, noop } from "@tanstack/react-query"
import { createMemoryHistory } from "@tanstack/react-router"
import { getRequest } from "@tanstack/react-start/server"
import { vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import type { Testing } from "~/src/modules/_core/types/testing"

import { present } from "~/src/lib/testing/lib/present"
import { openSession } from "~/src/lib/testing/lib/session"
import { createTestRequestUrl } from "~/src/lib/testing/lib/test-request"

import { getRouter } from "~/src/router"

const VISIT_STEPS: readonly ((visit: Testing["page"] & { readonly queryClient: QueryClient }) => void)[] = [openSession]

export const createPage = (page: Testing["page"]) => {
  const { locale = I18N.DEFAULT_LOCALE, path, seed = noop } = page
  const router = getRouter()
  const { context } = router.options
  const url = localizePathname({ locale, pathname: path })

  for (const step of VISIT_STEPS) {
    step({ ...page, queryClient: context.queryClient })
  }

  vi.mocked(getRequest).mockReturnValue(new Request(createTestRequestUrl(url)))
  context.queryClient.setDefaultOptions({ mutations: { retry: false }, queries: { retry: false, staleTime: Infinity } })

  seed(context.queryClient)
  router.update({ context, defaultPendingMinMs: 0, history: createMemoryHistory({ initialEntries: [url] }) })

  return router
}

export const openPage = async (page: Testing["page"]) => {
  const router = createPage(page)
  await router.load()

  return router
}

export const leafMatch = ({ state }: ReturnType<typeof createPage>) => present(state.matches.at(-1))
