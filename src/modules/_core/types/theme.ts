import type { THEME } from "~/src/modules/_core/constants/theme"

export interface Theme {
  name: (typeof THEME.NAME)[keyof typeof THEME.NAME]
}
