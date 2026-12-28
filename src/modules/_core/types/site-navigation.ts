import type { NAVIGATION_GROUP } from "~/src/modules/_core/constants/navigation-group"

import type { ROUTES } from "~/src/routes"

export interface SiteNavigation {
  entry: { readonly label: string; readonly to: string }
  footerColumn: {
    readonly key: (typeof NAVIGATION_GROUP.FOOTER)[keyof typeof NAVIGATION_GROUP.FOOTER]
    readonly links: readonly SiteNavigation["link"][]
    readonly sections?: readonly string[]
  }
  link: SiteNavigation["entry"] & {
    readonly hash?: string
    readonly signedIn?: Pick<SiteNavigation["entry"], "label">
  }
  navigation: {
    readonly FOOTER: readonly SiteNavigation["footerColumn"][]
    readonly HEADER: readonly SiteNavigation["link"][]
  }
  visitorNavigation: {
    readonly footer: readonly SiteNavigation["footerColumn"][]
    readonly header: readonly SiteNavigation["link"][]
  }
  workspace: typeof ROUTES.ADMIN.INDEX | typeof ROUTES.APP.INDEX
}
