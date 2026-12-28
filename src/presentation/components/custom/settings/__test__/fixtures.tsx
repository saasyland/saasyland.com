import type { ReactElement } from "react"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  RouterContextProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  stripSearchParams,
} from "@tanstack/react-router"
import { render } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl/react"
import { vi } from "vite-plus/test"

import { AriaProvider } from "~/src/providers/aria-provider"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localeRewrite } from "~/src/integrations/use-intl/i18n.locale"

import { SETTINGS } from "~/src/modules/_core/constants/settings"
import type { Testing } from "~/src/modules/_core/types/testing"
import type { Account } from "~/src/modules/account/account.types"
import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { ROUTES } from "~/src/routes"

export const SETTINGS_DATE = new Date("2026-09-20T12:00:00Z")

const settingsMessages = getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)

const linkedAccount = (providerId: string): Account["linked"] => ({
  createdAt: SETTINGS_DATE,
  id: `${providerId}-account`,
  providerId,
})

export const CREDENTIAL_ACCOUNT = linkedAccount(AUTH.PROVIDER.CREDENTIAL)
export const GITHUB_ACCOUNT = linkedAccount(AUTH.PROVIDER.GITHUB)
export const GOOGLE_ACCOUNT = linkedAccount(AUTH.PROVIDER.GOOGLE)

const settingsRouter = (path: string) => {
  const rootRoute = createRootRoute()
  const pages = [ROUTES.ADMIN.SETTINGS, ROUTES.APP.SETTINGS.INDEX].map((page) =>
    createRoute({
      getParentRoute: () => rootRoute,
      path: page,
      validateSearch: authZodSchemas.settingsSearch,
      search: { middlewares: [stripSearchParams({ tab: SETTINGS.TAB.PROFILE })] },
    }),
  )

  return createRouter({
    history: createMemoryHistory({ initialEntries: [path] }),
    rewrite: localeRewrite,
    routeTree: rootRoute.addChildren(pages),
  })
}

const settingsQueryClient = ({
  accounts = [CREDENTIAL_ACCOUNT],
  seed,
  session = createAuthSessionFixture(),
}: Testing["settingsPage"]): QueryClient => {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false, staleTime: Infinity } } })
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, session)
  queryClient.setQueryData(listAccountsQuery.queryKey, [...accounts])
  seed?.(queryClient)

  return queryClient
}

export const renderSettings = ({ ui, ...options }: Testing["settingsPage"] & { readonly ui: ReactElement }) => {
  const { locale = I18N.SUPPORTED_LOCALE.EN_US, messages = settingsMessages, path = ROUTES.APP.SETTINGS.INDEX } = options
  const queryClient = settingsQueryClient(options)
  const invalidate = vi.spyOn(queryClient, "invalidateQueries").mockResolvedValue()
  const router = settingsRouter(path)
  const result = render(
    <QueryClientProvider client={queryClient}>
      <RouterContextProvider router={router}>
        <AriaProvider>
          <IntlProvider formats={I18N.FORMATS} locale={locale} messages={messages} timeZone={I18N.DEFAULT_TIMEZONE}>
            {ui}
          </IntlProvider>
        </AriaProvider>
      </RouterContextProvider>
    </QueryClientProvider>,
  )

  return { ...result, invalidate, queryClient, router, user: userEvent.setup({ delay: null }) }
}
