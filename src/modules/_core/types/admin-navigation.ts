import type { NAVIGATION_GROUP } from "~/src/modules/_core/constants/navigation-group"
import type { AppNavigation } from "~/src/modules/_core/types/app-navigation"
import type { SiteNavigation } from "~/src/modules/_core/types/site-navigation"

import type { ROUTES } from "~/src/routes"

export interface AdminNavigation {
  entry: AppNavigation["entry"] & {
    readonly breadcrumbs?: readonly SiteNavigation["entry"][]
    readonly permission: AdminNavigation["permission"]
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
  permission: {
    readonly admin?: readonly "access"[]
    readonly analytics?: readonly "read"[]
    readonly blog?: readonly "read"[]
    readonly course?: readonly ("create" | "read")[]
    readonly newsletter?: readonly "read"[]
    readonly order?: readonly "read"[]
    readonly product?: readonly "read"[]
    readonly user?: readonly "list"[]
  }
  userTab: SiteNavigation["entry"] & {
    readonly to: Exclude<(typeof ROUTES.ADMIN.USERS)[keyof typeof ROUTES.ADMIN.USERS], typeof ROUTES.ADMIN.USERS.USER>
  }
}
