import { describe, expect, it, vi } from "vite-plus/test"

import { SIDEBAR } from "~/src/modules/_core/constants/sidebar"
import { THEME } from "~/src/modules/_core/constants/theme"

import { getStoredTheme } from "~/src/lib/browser/theme-selection"
import { writeCookie } from "~/src/lib/browser/write-cookie"

vi.mock(import("@tanstack/react-start"), async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    createIsomorphicFn: () => Object.assign(actual.createIsomorphicFn(), { server: () => actual.createIsomorphicFn() }),
  }
})

describe("the theme cookie in the browser", () => {
  it("reads the theme from the browser document cookie", () => {
    writeCookie({ name: SIDEBAR.COOKIE.NAME, value: "true" })
    writeCookie({ name: THEME.COOKIE_NAME, value: THEME.NAME.DARK })

    expect(getStoredTheme()).toBe(THEME.NAME.DARK)
  })

  it("falls back to the default theme when the browser has no theme cookie", () => {
    expect(getStoredTheme()).toBe(THEME.DEFAULT_THEME)
  })
})
