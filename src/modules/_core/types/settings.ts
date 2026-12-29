import type { Auth } from "~/src/integrations/better-auth/auth.types"

import type { SETTINGS } from "~/src/modules/_core/constants/settings"

export interface Settings {
  entry: { readonly permission?: Auth["permission"]; readonly tab: Settings["tab"] }
  tab: (typeof SETTINGS.TAB)[keyof typeof SETTINGS.TAB]
}
