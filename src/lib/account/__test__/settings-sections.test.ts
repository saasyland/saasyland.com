import { describe, expect, it } from "vite-plus/test"

import { SETTINGS_TAB, SETTINGS_TABS } from "~/src/data/auth"

import { settingsSections } from "~/src/lib/account/settings-sections"

describe("settings sections", () => {
  it("lists every section in order with Business, and every other one without it", () => {
    expect(settingsSections(true)).toStrictEqual(SETTINGS_TABS)
    expect(settingsSections(false)).toStrictEqual(SETTINGS_TABS.filter((section) => section !== SETTINGS_TAB.BUSINESS))
  })
})
