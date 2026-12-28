import { BookOpen, CreditCard, GraduationCap, Home, KeyRound, Settings } from "lucide-react"

import { ROUTES } from "~/src/routes"

const PAGES = [
  { icon: Home, label: "navigation.auth.app.overview", to: ROUTES.APP.INDEX },
  { icon: GraduationCap, label: "navigation.courses.app.courses", to: ROUTES.COURSES.INDEX },
  { icon: KeyRound, label: "navigation.license.app.license", to: ROUTES.APP.LICENSE },
  { icon: CreditCard, label: "navigation.billing.app.billing", to: ROUTES.APP.BILLING },
  { icon: Settings, label: "navigation.auth.app.settings", to: ROUTES.APP.SETTINGS.INDEX },
] as const

export const APP_NAVIGATION = {
  COMMAND_ACTIONS: [{ icon: BookOpen, label: "navigation.workspace.command.docs", to: ROUTES.DOCS.INDEX }],
  PAGES,
  PHONE_PAGES: PAGES.filter(({ to }) => to !== ROUTES.APP.SETTINGS.INDEX),
  RESOURCES: [{ icon: BookOpen, label: "navigation.workspace.resources.docs", to: ROUTES.DOCS.INDEX }],
} as const
