import { SETTINGS } from "~/src/modules/_core/constants/settings"
import type { Settings } from "~/src/modules/_core/types/settings"

export const settingsSections = (hasBusiness: boolean): readonly Settings["tab"][] =>
  SETTINGS.TABS.filter((section) => hasBusiness || section !== SETTINGS.TAB.BUSINESS)
