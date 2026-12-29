import { render } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { SETTINGS } from "~/src/modules/_core/constants/settings"

import { renderSettings } from "~/src/presentation/components/custom/settings/__test__/fixtures"
import { DeleteAccountCardPending } from "~/src/presentation/components/custom/settings/delete-account-card-pending"
import { SettingsPending } from "~/src/presentation/components/custom/settings/settings-pending"

import { ROUTES } from "~/src/routes"

const skeletonsIn = ({ container, slot }: { readonly container: HTMLElement; readonly slot: string }): number =>
  container.querySelectorAll(`[data-slot=${slot}] [data-slot=skeleton]`).length

describe("settings skeletons", () => {
  it.each([
    { path: ROUTES.ADMIN.SETTINGS, role: AUTH.ROLE.ADMIN, sections: SETTINGS.TABS.ADMIN.length },
    { path: ROUTES.ADMIN.SETTINGS, role: AUTH.ROLE.EDITOR, sections: SETTINGS.TABS.ADMIN.length - 1 },
    { path: ROUTES.APP.SETTINGS.INDEX, role: AUTH.ROLE.ADMIN, sections: SETTINGS.TABS.APP.length },
  ])("draws $sections menu entries at $path for the $role role, then one section card", ({ path, role, sections }) => {
    const { container } = renderSettings({ path, session: createAuthSessionFixture({ role }), ui: <SettingsPending /> })
    const menu = container.querySelector("[data-slot=card]")?.previousElementSibling

    expect(menu?.querySelectorAll("[data-slot=skeleton]")).toHaveLength(sections)
    expect(container.querySelectorAll("[data-slot=card]")).toHaveLength(1)
  })

  it("draws the section's title and description, then a row with a field and its save and a row with a badge, the address and its button", () => {
    const { container } = renderSettings({ ui: <SettingsPending /> })
    const rows = container.querySelectorAll("[data-slot=card] > :last-child > div")

    expect(skeletonsIn({ container, slot: "card-header" })).toBe(2)
    expect([...rows].map((row) => row.querySelectorAll("[data-slot=skeleton]").length)).toStrictEqual([4, 5])
  })

  it("draws the delete account card's title without a badge, its notices and its button", () => {
    const { container } = render(<DeleteAccountCardPending />)

    expect(skeletonsIn({ container, slot: "card-header" })).toBe(2)
    expect(skeletonsIn({ container, slot: "card-content" })).toBe(2)
    expect(skeletonsIn({ container, slot: "card-footer" })).toBe(1)
  })
})
