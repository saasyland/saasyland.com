import { createIsomorphicFn } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"
import type { Key } from "react-aria-components"

import { THEME } from "~/src/modules/_core/constants/theme"
import type { Theme } from "~/src/modules/_core/types/theme"

import { readCookie } from "~/src/lib/http/cookie"

const THEME_VALUES: readonly string[] = THEME.THEMES

export const isThemeSelection = (value?: Key | null): value is Theme["name"] => typeof value === "string" && THEME_VALUES.includes(value)

const readThemeCookie = createIsomorphicFn()
  .server(() => readCookie({ header: getRequest().headers.get("cookie"), name: THEME.COOKIE_NAME }))
  .client(() => readCookie({ header: globalThis.document.cookie, name: THEME.COOKIE_NAME }))

export const getStoredTheme = (): Theme["name"] => {
  const stored = readThemeCookie()

  return isThemeSelection(stored) ? stored : THEME.DEFAULT_THEME
}
