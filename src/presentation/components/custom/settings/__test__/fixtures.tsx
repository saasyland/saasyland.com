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
import type { AbstractIntlMessages } from "use-intl"
import { IntlProvider } from "use-intl/react"
import { vi } from "vite-plus/test"

import { AriaProvider } from "~/src/providers/aria-provider"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { DEFAULT_ROLE_CODE, type Role } from "~/src/integrations/better-auth/auth.access"
import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"
import { settingsSearchSchema } from "~/src/integrations/better-auth/auth.zod"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { LOCALE_REWRITE } from "~/src/integrations/use-intl/i18n.utils"

import type { Account } from "~/src/modules/account/account.types"
import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { SETTINGS_TAB } from "~/src/data/auth"

import { ROUTES } from "~/src/routes"

type SettingsSession = ReturnType<typeof createAuthSessionFixture>

export interface SettingsRenderOptions {
  readonly accounts?: readonly Account["linked"][]
  readonly locale?: string
  readonly messages?: AbstractIntlMessages
  readonly path?: string
  readonly seed?: (queryClient: QueryClient) => void
  readonly session?: SettingsSession | null
}

export const SETTINGS_DATE = new Date("2026-09-20T12:00:00Z")

const settingsMessages = getTestMessages("en-US")

const linkedAccount = (providerId: string): Account["linked"] => ({
  createdAt: SETTINGS_DATE,
  id: `${providerId}-account`,
  providerId,
})

export const CREDENTIAL_ACCOUNT = linkedAccount(AUTH_PROVIDER.CREDENTIAL)
export const GITHUB_ACCOUNT = linkedAccount(AUTH_PROVIDER.GITHUB)
export const GOOGLE_ACCOUNT = linkedAccount(AUTH_PROVIDER.GOOGLE)

interface SettingsSessionOptions {
  readonly emailVerified?: boolean
  readonly role?: Role
  readonly twoFactorEnabled?: boolean
}

export const settingsSession = ({
  emailVerified = true,
  role = DEFAULT_ROLE_CODE,
  twoFactorEnabled = false,
}: SettingsSessionOptions = {}): SettingsSession => {
  const session = createAuthSessionFixture({ role })

  return { ...session, user: { ...session.user, emailVerified, twoFactorEnabled } }
}

const settingsRouter = (path: string) => {
  const rootRoute = createRootRoute()
  const pages = [ROUTES.ADMIN.SETTINGS, ROUTES.APP.SETTINGS.INDEX].map((page) =>
    createRoute({
      getParentRoute: () => rootRoute,
      path: page,
      search: { middlewares: [stripSearchParams({ tab: SETTINGS_TAB.PROFILE })] },
      validateSearch: settingsSearchSchema,
    }),
  )

  return createRouter({
    history: createMemoryHistory({ initialEntries: [path] }),
    rewrite: LOCALE_REWRITE,
    routeTree: rootRoute.addChildren(pages),
  })
}

const settingsQueryClient = ({
  accounts = [CREDENTIAL_ACCOUNT],
  seed,
  session = settingsSession(),
}: SettingsRenderOptions): QueryClient => {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false, staleTime: Infinity } } })
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, session)
  queryClient.setQueryData(listAccountsQuery.queryKey, [...accounts])
  seed?.(queryClient)

  return queryClient
}

export const renderSettings = ({ ui, ...options }: SettingsRenderOptions & { readonly ui: ReactElement }) => {
  const { locale = "en-US", messages = settingsMessages, path = ROUTES.APP.SETTINGS.INDEX } = options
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
