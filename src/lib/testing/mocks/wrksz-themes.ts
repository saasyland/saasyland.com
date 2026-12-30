import { type PropsWithChildren, type ReactElement, createElement } from "react"

import { vi } from "vite-plus/test"

import { THEME } from "~/src/modules/_core/constants/theme"
import type { Theme } from "~/src/modules/_core/types/theme"

interface ThemeProviderProps<Themes extends string = Theme["name"]> extends PropsWithChildren {
  defaultTheme?: Themes
  disableTransitionOnChange?: boolean
  enableSameDocumentSync?: boolean
  storage?: string
  storageKey?: string
}

export const ThemeProvider = <Themes extends string = Theme["name"]>(props: Readonly<ThemeProviderProps<Themes>>): ReactElement => {
  const { children, enableSameDocumentSync = false } = props

  return createElement("div", { "data-same-document-sync": enableSameDocumentSync, "data-testid": "theme-provider" }, children)
}

export { ThemeProvider as ClientThemeProvider }

export const setThemeMock = vi.fn<(theme: Theme["name"]) => void>()
export const themeState: { value: Theme["name"] | undefined } = { value: THEME.DEFAULT_THEME }

export const useTheme = (): { setTheme: (theme: Theme["name"]) => void; theme: Theme["name"] | undefined } => ({
  setTheme: setThemeMock,
  theme: themeState.value,
})
