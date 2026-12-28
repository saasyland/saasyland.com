import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { THEME } from "~/src/modules/_core/constants/theme"

import { getStoredTheme, isThemeSelection } from "~/src/lib/browser/theme-selection"

describe("theme value guard", () => {
  it("accepts known theme keys", () => {
    expect(isThemeSelection(THEME.NAME.LIGHT)).toBe(true)
    expect(isThemeSelection(THEME.NAME.DARK)).toBe(true)
    expect(isThemeSelection(THEME.NAME.SYSTEM)).toBe(true)
  })

  it("rejects non-string and unknown keys", () => {
    expect(isThemeSelection(Number.NaN)).toBe(false)
    expect(isThemeSelection("invalid-theme")).toBe(false)
    expect(isThemeSelection(null)).toBe(false)
  })
})

describe("stored theme", () => {
  it.each([
    [THEME.NAME.DARK, THEME.NAME.DARK],
    [THEME.NAME.LIGHT, THEME.NAME.LIGHT],
    ["unknown", THEME.DEFAULT_THEME],
  ])("reads %s from the theme cookie as %s", (stored, theme) => {
    vi.mocked(getRequest).mockReturnValue(new Request("http://127.0.0.1:3000/", { headers: { cookie: `${THEME.COOKIE_NAME}=${stored}` } }))

    expect(getStoredTheme()).toBe(theme)
  })

  it("uses the default theme without a cookie", () => {
    expect(getStoredTheme()).toBe(THEME.DEFAULT_THEME)
  })
})
