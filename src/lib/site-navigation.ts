import { FOOTER_NAVIGATION, HEADER_NAVIGATION } from "~/src/data/navigation"
import type { FooterNavigationColumn, SiteEntry } from "~/src/data/navigation.constants"

export interface SiteNavigation {
  readonly footer: readonly FooterNavigationColumn[]
  readonly header: readonly SiteEntry[]
}

export const siteNavigation = (workspace?: string): SiteNavigation => {
  const toWorkspace = (entry: SiteEntry): SiteEntry => ("signedIn" in entry ? { ...entry, to: workspace ?? entry.to } : entry)

  return {
    footer: FOOTER_NAVIGATION.map(({ key, links }) => ({ key, links: links.map((entry) => toWorkspace(entry)) })),
    header: HEADER_NAVIGATION.map((entry) => toWorkspace(entry)),
  }
}
