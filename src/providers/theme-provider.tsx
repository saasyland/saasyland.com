import type { JSX, PropsWithChildren } from "react"

import { ClientThemeProvider as WrkszThemeProvider } from "@wrksz/themes/client/extended-provider"

import { STORAGE } from "~/src/modules/_core/constants/storage"
import { THEME } from "~/src/modules/_core/constants/theme"

import { getStoredTheme } from "~/src/lib/browser/theme-selection"

export const ThemeProvider = ({ children }: PropsWithChildren): JSX.Element => (
  <WrkszThemeProvider
    defaultTheme={THEME.DEFAULT_THEME}
    disableTransitionOnChange
    enableSameDocumentSync
    initialTheme={getStoredTheme()}
    storage={STORAGE.COOKIE}
    storageKey={THEME.COOKIE_NAME}
  >
    {children}
  </WrkszThemeProvider>
)
