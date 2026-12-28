import { type QueryClient, noop } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import { vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { listUserSessionsQuery } from "~/src/modules/session/use-cases/list-user-sessions"
import { getUserQuery } from "~/src/modules/user/use-cases/get-user"

import { present } from "~/src/lib/testing/lib/present"
import { renderPage } from "~/src/lib/testing/render/page"

import { seedAdminQueries } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { adminUser } from "~/src/presentation/components/custom/admin/__test__/fixtures/auth"

import { ROUTES } from "~/src/routes"

export const PROFILE_USER = adminUser()

export const renderUserProfile = async (seed: (queryClient: QueryClient) => void = noop) => {
  const page = await renderPage({
    account: { role: AUTH.ROLE.ADMIN, timezone: I18N.DEFAULT_TIMEZONE },
    path: `${ROUTES.ADMIN.USERS.INDEX}/${PROFILE_USER.id}`,

    seed: (queryClient) => {
      seedAdminQueries(queryClient)
      queryClient.setQueryData(getUserQuery({ userId: PROFILE_USER.id }).queryKey, PROFILE_USER)
      queryClient.setQueryData(listUserSessionsQuery({ userId: PROFILE_USER.id }).queryKey, [])
      seed(queryClient)
    },
  })
  const invalidateQueries = vi.spyOn(page.queryClient, "invalidateQueries").mockResolvedValue()

  return { ...page, invalidateQueries }
}

export const profileCard = (title: string): HTMLElement =>
  present(screen.getByRole("heading", { level: 2, name: title }).closest<HTMLElement>("[data-slot=card]"))
