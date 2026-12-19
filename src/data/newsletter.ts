import { FEATURE_STATUS, type FeatureStatus, type NavigationEntry } from "~/src/data/navigation.constants"

import { ROUTES } from "~/src/routes"

export const NEWSLETTER_SENDING: FeatureStatus = FEATURE_STATUS.AVAILABLE

export const NEWSLETTER_TABS = [
  { label: "navigation.newsletter.tabs.subscribers", to: ROUTES.ADMIN.NEWSLETTER.INDEX },
  { label: "navigation.newsletter.tabs.issues", to: ROUTES.ADMIN.NEWSLETTER.ISSUES },
] as const satisfies readonly NavigationEntry[]
