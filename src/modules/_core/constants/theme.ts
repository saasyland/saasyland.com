import { APP_DOMAIN } from "~/src/presentation/branding"

const NAME = { DARK: "dark", LIGHT: "light", SYSTEM: "system" } as const

export const THEME = {
  COLORS: {
    [NAME.DARK]: { background: "oklch(0.168 0.005 265)", foreground: "oklch(0.977 0.002 265)" },
    [NAME.LIGHT]: { background: "oklch(1 0 0)", foreground: "oklch(0.17 0.005 265)" },
  },
  COOKIE_NAME: `${APP_DOMAIN}_theme`,
  DEFAULT_THEME: NAME.SYSTEM,
  NAME,
  THEMES: [NAME.LIGHT, NAME.DARK, NAME.SYSTEM],
} as const
