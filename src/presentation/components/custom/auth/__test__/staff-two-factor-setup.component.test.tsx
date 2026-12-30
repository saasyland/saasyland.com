import { act, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { SETTINGS } from "~/src/modules/_core/constants/settings"
import { GITHUB_ACCOUNT } from "~/src/modules/account/__test__/fixtures/linked-accounts"
import { TWO_FACTOR } from "~/src/modules/two-factor/two-factor.constants"

import { present } from "~/src/lib/testing/lib/present"

import { StaffTwoFactorSetup } from "~/src/presentation/components/custom/auth/staff-two-factor-setup"
import { renderSettings } from "~/src/presentation/components/custom/settings/__test__/fixtures"
import type { TwoFactorDialog } from "~/src/presentation/components/custom/settings/two-factor-dialog"

import messages from "~/messages/en-US/pages.auth.two-factor-setup.json"
import { ROUTES } from "~/src/routes"

const dialog = vi.hoisted(() => vi.fn<typeof TwoFactorDialog>())

vi.mock(import("~/src/presentation/components/custom/settings/two-factor-dialog"), async (importOriginal) => ({
  ...(await importOriginal()),
  TwoFactorDialog: dialog,
}))

const lastDialog = () => {
  const props = present(dialog.mock.lastCall?.[0])

  return props
}

beforeEach(() => {
  dialog.mockReset().mockReturnValue(<div />)
})

describe("the staff two-factor step", () => {
  it("lists what setup needs and opens the two-factor dialog from its button", async () => {
    const { user } = renderSettings({
      session: createAuthSessionFixture({ role: AUTH.ROLE.EDITOR, twoFactorEnabled: false }),
      ui: <StaffTwoFactorSetup />,
    })

    expect(screen.getByRole("heading", { level: 2, name: messages.needs.title })).toBeVisible()
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toStrictEqual(
      TWO_FACTOR.STAFF_NEEDS.map((need) => messages.needs[need]),
    )
    expect(screen.getByRole("link", { name: messages.workspace })).toHaveAttribute("href", ROUTES.APP.INDEX)
    expect(lastDialog().isOpen).toBe(false)

    await user.click(screen.getByRole("button", { name: messages.start }))

    expect(lastDialog()).toMatchObject({ intent: TWO_FACTOR.INTENT.ENABLE, isOpen: true })
  })

  it("closes the two-factor dialog when it asks to", async () => {
    const { user } = renderSettings({
      session: createAuthSessionFixture({ role: AUTH.ROLE.ADMIN, twoFactorEnabled: false }),
      ui: <StaffTwoFactorSetup />,
    })
    await user.click(screen.getByRole("button", { name: messages.start }))

    act(() => {
      lastDialog().onClose()
    })

    expect(lastDialog().isOpen).toBe(false)
  })

  it("asks an account without a password to set one in its security settings first", () => {
    renderSettings({
      accounts: [GITHUB_ACCOUNT],
      session: createAuthSessionFixture({ role: AUTH.ROLE.EDITOR, twoFactorEnabled: false }),
      ui: <StaffTwoFactorSetup />,
    })

    expect(screen.getByRole("note")).toHaveTextContent(messages.needsPassword)
    expect(screen.queryByRole("button", { name: messages.start })).not.toBeInTheDocument()
    expect(screen.getByRole("link", { name: messages.setPassword })).toHaveAttribute(
      "href",
      `${ROUTES.APP.SETTINGS.INDEX}?tab=${SETTINGS.TAB.SECURITY}`,
    )
  })
})
