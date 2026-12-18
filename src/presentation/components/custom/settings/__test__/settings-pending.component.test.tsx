import { render } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { SETTINGS_TAB, SETTINGS_TABS } from "~/src/data/auth"

import {
  DeleteAccountCardPending,
  SettingsSectionsPending,
  settingsSections,
} from "~/src/presentation/components/custom/settings/settings-pending"

const skeletonsIn = ({ container, slot }: { readonly container: HTMLElement; readonly slot: string }): number =>
  container.querySelectorAll(`[data-slot=${slot}] [data-slot=skeleton]`).length

describe("settings sections", () => {
  it("lists every section in order with Business, and every other one without it", () => {
    expect(settingsSections(true)).toStrictEqual(SETTINGS_TABS)
    expect(settingsSections(false)).toStrictEqual(SETTINGS_TABS.filter((section) => section !== SETTINGS_TAB.BUSINESS))
  })
})

describe("settings skeletons", () => {
  it.each([true, false])("draws one menu entry per section, with Business %s, then one section card", (hasBusiness) => {
    const { container } = render(<SettingsSectionsPending hasBusiness={hasBusiness} />)
    const [menu] = container.firstElementChild?.children ?? []

    expect(menu?.querySelectorAll("[data-slot=skeleton]")).toHaveLength(settingsSections(hasBusiness).length)
    expect(container.querySelectorAll("[data-slot=card]")).toHaveLength(1)
  })

  it("draws the section's title and description, then a row with a field and its save and a row with a badge, the address and its button", () => {
    const { container } = render(<SettingsSectionsPending hasBusiness={false} />)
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
