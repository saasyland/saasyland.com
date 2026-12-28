import { QueryClient, noop } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { vi } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { COURSES_READ_AT } from "~/src/modules/course/__test__/fixtures/current-course"
import { currentCoursesQuery } from "~/src/modules/course/use-cases/get-current-courses"
import { currentLicenseKeyQuery } from "~/src/modules/license/use-cases/get-current-license-key"

import { controlTimers } from "~/src/lib/testing/lib/clock"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { AppCommandPalette } from "~/src/presentation/components/custom/app/app-command-palette"

import paletteMessages from "~/messages/en-US/components.custom.command-palette.json"
import { ROUTES } from "~/src/routes"

type PaletteSeed = (queryClient: QueryClient) => void

const EMPTY_WORKSPACE: readonly PaletteSeed[] = [
  (queryClient) => {
    queryClient.setQueryData(currentCoursesQuery({ locale: I18N.DEFAULT_LOCALE }).queryKey, { courses: [], readAt: COURSES_READ_AT })
  },
  (queryClient) => {
    queryClient.setQueryData(currentLicenseKeyQuery.queryKey, { isPending: false })
  },
]

export const renderAppPalette = (seed: PaletteSeed = noop) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  for (const empty of EMPTY_WORKSPACE) {
    empty(queryClient)
  }

  seed(queryClient)
  const { router } = renderWithRouter({
    queryClient,
    router: createTestRouter({ path: ROUTES.APP.INDEX }),
    ui: (
      <IntlProvider
        formats={I18N.FORMATS}
        locale={I18N.DEFAULT_LOCALE}
        messages={getTestMessages(I18N.DEFAULT_LOCALE)}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
        <AppCommandPalette />
      </IntlProvider>
    ),
  })
  const navigate = vi.spyOn(router, "navigate").mockResolvedValue()
  const preloadRoute = vi.spyOn(router, "preloadRoute").mockResolvedValue(undefined)
  const user = controlTimers()

  return {
    navigate,

    open: async (): Promise<HTMLElement> => {
      await user.click(screen.getByRole("button", { name: paletteMessages.app.title }))

      return screen.findByRole("dialog")
    },

    preloadRoute,
    queryClient,
    user,
  }
}
