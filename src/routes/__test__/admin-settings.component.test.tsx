import { screen, waitFor } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { SETTINGS } from "~/src/modules/_core/constants/settings"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { renderPage } from "~/src/lib/testing/render/page"

import { seedAdminQueries } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { adminBusinessProfile } from "~/src/presentation/components/custom/admin/__test__/fixtures/auth"

import securityMessages from "~/messages/en-US/auth.security.json"
import preferencesMessages from "~/messages/en-US/components.custom.preferences-card.json"
import settingsMessages from "~/messages/en-US/components.custom.settings.json"
import pageMessages from "~/messages/en-US/pages.admin.settings.json"
import timezones from "~/messages/en-US/timezones.json"
import { ROUTES } from "~/src/routes"

const renderSettings = (tab: (typeof SETTINGS.TAB)[keyof typeof SETTINGS.TAB]) =>
  renderPage({ account: { role: AUTH.ROLE.ADMIN }, path: `${ROUTES.ADMIN.SETTINGS}?tab=${tab}`, seed: seedAdminQueries })

describe("admin settings", () => {
  it("lists the business section for an admin, with its logo and its profile, and nothing that deletes the account", async () => {
    await renderSettings(SETTINGS.TAB.BUSINESS)

    expect(screen.getByRole("heading", { level: 1, name: pageMessages.title })).toBeVisible()
    expect(screen.getByRole("heading", { level: 2, name: settingsMessages.sections.business.title })).toBeVisible()
    expect(screen.getByRole("textbox", { name: pageMessages.business.name })).toHaveValue(adminBusinessProfile().name)
    expect(screen.getByRole("heading", { level: 3, name: pageMessages.logo.title })).toBeVisible()
    expect(screen.queryByRole("button", { name: /delete/iu })).toBeNull()
  })

  it("shows the admin's own saved time zone and no newsletter switch, and UTC once the session ends", async () => {
    const { queryClient } = await renderSettings(SETTINGS.TAB.PREFERENCES)
    const timezone = screen.getByRole("combobox", { name: preferencesMessages.timezone.label })

    expect(timezone).toHaveValue(timezones["Europe/Warsaw"])
    expect(screen.queryByRole("switch")).toBeNull()

    queryClient.setQueryData(getCurrentSessionQuery.queryKey, null)

    await waitFor(() => {
      expect(timezone).toHaveValue(timezones.UTC)
    })

    expect(screen.getByRole("tab", { name: settingsMessages.sections.security.title })).toHaveAttribute(
      "href",
      `${ROUTES.ADMIN.SETTINGS}?tab=${SETTINGS.TAB.SECURITY}`,
    )
  })

  it("keeps the security controls on the page once the session ends", async () => {
    const { queryClient } = await renderSettings(SETTINGS.TAB.SECURITY)

    queryClient.setQueryData(getCurrentSessionQuery.queryKey, null)

    await expect(screen.findByRole("button", { name: securityMessages.twoFactor.enable })).resolves.toBeVisible()
    expect(screen.getByRole("tab", { name: settingsMessages.sections.security.title })).toHaveAttribute("aria-selected", "true")
    expect(screen.getByLabelText(securityMessages.password.current)).toHaveValue("")
  })

  it("sums up the admin's account without a way to delete it", async () => {
    await renderSettings(SETTINGS.TAB.ACCOUNT)

    expect(screen.getByRole("heading", { level: 3, name: settingsMessages.account.permissions.title })).toBeVisible()
    expect(screen.getByText(settingsMessages.account.roles.admin)).toBeVisible()
    expect(screen.queryByRole("button", { name: securityMessages.delete.start })).toBeNull()
  })
})
