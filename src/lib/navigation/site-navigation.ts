import { SITE_NAVIGATION } from "~/src/modules/_core/constants/site-navigation"
import type { SiteNavigation } from "~/src/modules/_core/types/site-navigation"

export const siteNavigation = (workspace?: string): SiteNavigation["visitorNavigation"] => {
  const toWorkspace = (entry: SiteNavigation["link"]): SiteNavigation["link"] =>
    entry.signedIn ? { ...entry, to: workspace ?? entry.to } : entry

  return {
    footer: SITE_NAVIGATION.FOOTER.map((column) => ({ ...column, links: column.links.map((entry) => toWorkspace(entry)) })),
    header: SITE_NAVIGATION.HEADER.map((entry) => toWorkspace(entry)),
  }
}
