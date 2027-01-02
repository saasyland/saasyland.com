import { QueryClient } from "@tanstack/react-query"
import { act, screen, waitFor } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"

import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { renderWithRouter } from "~/src/lib/testing/render/render"
import { TestMessages } from "~/src/lib/testing/render/test-messages"

import { AppSidebarAccount } from "~/src/presentation/components/custom/app/app-sidebar-account"

import messages from "~/messages/en-US/pages.app.sidebar.json"

describe(AppSidebarAccount, () => {
  it("hides the account once the session ends", async () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(currentSessionQuery.queryKey, createAuthSessionFixture())
    renderWithRouter({
      queryClient,
      ui: (
        <TestMessages>
          <AppSidebarAccount />
        </TestMessages>
      ),
    })

    expect(screen.getByRole("region", { name: messages.account.label })).toBeVisible()

    act(() => {
      queryClient.setQueryData(currentSessionQuery.queryKey, null)
    })

    await waitFor(() => {
      expect(screen.queryByRole("region", { name: messages.account.label })).not.toBeInTheDocument()
    })
  })
})
