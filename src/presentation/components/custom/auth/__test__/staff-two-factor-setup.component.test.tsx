import { act, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"

import { TWO_FACTOR_INTENT } from "~/src/modules/two-factor/two-factor.constants"

import { SETTINGS_TAB } from "~/src/data/auth"

import { StaffTwoFactorSetup } from "~/src/presentation/components/custom/auth/staff-two-factor-setup"
import { STAFF_TWO_FACTOR_NEEDS } from "~/src/presentation/components/custom/auth/two-factor-setup-pending"
import { GITHUB_ACCOUNT, renderSettings, settingsSession } from "~/src/presentation/components/custom/settings/__test__/fixtures"
import type { TwoFactorDialog } from "~/src/presentation/components/custom/settings/two-factor-dialog"

import messages from "~/messages/en-US/pages.auth.two-factor-setup.json"
import { ROUTES } from "~/src/routes"

const dialog = vi.hoisted(() => vi.fn<typeof TwoFactorDialog>())

vi.mock(import("~/src/presentation/components/custom/settings/two-factor-dialog"), async (importOriginal) => ({
  ...(await importOriginal()),
  TwoFactorDialog: dialog,
}))

const lastDialog = () => {
  const props = dialog.mock.lastCall?.[0]
  if (!props) {
    throw new Error("The two-factor dialog was not rendered")
  }

  return props
}

beforeEach(() => {
  dialog.mockReset().mockReturnValue(<div />)
})

describe("the staff two-factor step", () => {
  it("lists what setup needs and opens the two-factor dialog from its button", async () => {
    const { user } = renderSettings({ session: settingsSession({ role: ROLE_CODES.EDITOR }), ui: <StaffTwoFactorSetup /> })

    expect(screen.getByRole("heading", { level: 2, name: messages.needs.title })).toBeVisible()
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toStrictEqual(
      STAFF_TWO_FACTOR_NEEDS.map((need) => messages.needs[need]),
    )
    expect(screen.getByRole("link", { name: messages.workspace })).toHaveAttribute("href", ROUTES.APP.INDEX)
    expect(lastDialog().isOpen).toBe(false)

    await user.click(screen.getByRole("button", { name: messages.start }))

    expect(lastDialog()).toMatchObject({ intent: TWO_FACTOR_INTENT.ENABLE, isOpen: true })
  })

  it("closes the two-factor dialog when it asks to", async () => {
    const { user } = renderSettings({ session: settingsSession({ role: ROLE_CODES.ADMIN }), ui: <StaffTwoFactorSetup /> })
    await user.click(screen.getByRole("button", { name: messages.start }))

    act(() => {
      lastDialog().onClose()
    })

    expect(lastDialog().isOpen).toBe(false)
  })

  it("asks an account without a password to set one in its security settings first", () => {
    renderSettings({ accounts: [GITHUB_ACCOUNT], session: settingsSession({ role: ROLE_CODES.EDITOR }), ui: <StaffTwoFactorSetup /> })

    expect(screen.getByRole("note")).toHaveTextContent(messages.needsPassword)
    expect(screen.queryByRole("button", { name: messages.start })).not.toBeInTheDocument()
    expect(screen.getByRole("link", { name: messages.setPassword })).toHaveAttribute(
      "href",
      `${ROUTES.APP.SETTINGS.INDEX}?tab=${SETTINGS_TAB.SECURITY}`,
    )
  })
})
