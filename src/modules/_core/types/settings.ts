import type { SETTINGS } from "~/src/modules/_core/constants/settings"

export interface Settings {
  tab: (typeof SETTINGS.TAB)[keyof typeof SETTINGS.TAB]
}
