import { APP_DOMAIN } from "~/src/presentation/branding"

const COLORS = {
  dark: { background: "oklch(0.168 0.005 265)", foreground: "oklch(0.977 0.002 265)" },
  light: { background: "oklch(1 0 0)", foreground: "oklch(0.17 0.005 265)" },
} as const

const COOKIE_NAME = `${APP_DOMAIN}_theme`

const THEMES = ["light", "dark", "system"] as const

export type ThemeSelection = (typeof THEMES)[number]

const DEFAULT_THEME = "system" satisfies (typeof THEMES)[number]

export const THEME = {
  COLORS,
  COOKIE_NAME,
  DEFAULT_THEME,
  THEMES,
} as const
