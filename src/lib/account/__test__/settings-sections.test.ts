import { describe, expect, it } from "vite-plus/test"

import { SETTINGS } from "~/src/modules/_core/constants/settings"

import { settingsSections } from "~/src/lib/account/settings-sections"

describe("settings sections", () => {
  it("lists every section in order with Business, and every other one without it", () => {
    expect(settingsSections(true)).toStrictEqual(SETTINGS.TABS)
    expect(settingsSections(false)).toStrictEqual(SETTINGS.TABS.filter((section) => section !== SETTINGS.TAB.BUSINESS))
  })
})
