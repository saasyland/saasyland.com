import { SETTINGS_TAB, SETTINGS_TABS, type SettingsTab } from "~/src/data/auth"

export const settingsSections = (hasBusiness: boolean): readonly SettingsTab[] =>
  SETTINGS_TABS.filter((section) => hasBusiness || section !== SETTINGS_TAB.BUSINESS)
