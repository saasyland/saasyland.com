import { afterEach, expect, it, vi } from "vite-plus/test"

import { THEME } from "~/src/modules/_core/constants/theme"

import { getStoredTheme } from "~/src/lib/browser/theme-selection"

vi.mock(import("@tanstack/react-start"), async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    createIsomorphicFn: () => Object.assign(actual.createIsomorphicFn(), { server: () => actual.createIsomorphicFn() }),
  }
})

afterEach(() => {
  document.cookie = "locale=; Max-Age=0; Path=/"
  document.cookie = `${THEME.COOKIE_NAME}=; Max-Age=0; Path=/`
})

it("reads the theme from the browser document cookie", () => {
  document.cookie = "locale=pl%2DPL; Path=/"
  document.cookie = `${THEME.COOKIE_NAME}=dark; Path=/`

  expect(getStoredTheme()).toBe("dark")
})

it("falls back to the default theme when the browser has no theme cookie", () => {
  expect(getStoredTheme()).toBe(THEME.DEFAULT_THEME)
})
