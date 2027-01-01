import type { NAVIGATION_GROUP } from "~/src/modules/_core/constants/navigation-group"
import type { AppNavigation } from "~/src/modules/_core/types/app-navigation"
import type { SiteNavigation } from "~/src/modules/_core/types/site-navigation"

import type { ROUTES } from "~/src/routes"

export interface AdminNavigation {
  entry: AppNavigation["entry"] & {
    readonly breadcrumbs?: readonly SiteNavigation["entry"][]
  }
  group: {
    readonly items: readonly AdminNavigation["entry"][]
    readonly key: (typeof NAVIGATION_GROUP.ADMIN)[keyof typeof NAVIGATION_GROUP.ADMIN]
  }
  navigation: {
    readonly COMMAND_ACTIONS: readonly AdminNavigation["entry"][]
    readonly DASHBOARD_ACTIONS: readonly AdminNavigation["entry"][]
    readonly GROUPS: readonly AdminNavigation["group"][]
    readonly NEWSLETTER_TABS: readonly AdminNavigation["newsletterTab"][]
    readonly USER_TABS: readonly AdminNavigation["userTab"][]
  }
  newsletterTab: SiteNavigation["entry"] & {
    readonly to: (typeof ROUTES.ADMIN.NEWSLETTER)[keyof typeof ROUTES.ADMIN.NEWSLETTER]
  }
  userTab: SiteNavigation["entry"] & {
    readonly to: Exclude<(typeof ROUTES.ADMIN.USERS)[keyof typeof ROUTES.ADMIN.USERS], typeof ROUTES.ADMIN.USERS.USER>
  }
}
