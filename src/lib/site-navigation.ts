import { FOOTER_NAVIGATION, HEADER_NAVIGATION } from "~/src/data/navigation"
import type { FooterNavigationColumn, SiteEntry } from "~/src/data/navigation.constants"

export interface SiteNavigation {
  readonly footer: readonly FooterNavigationColumn[]
  readonly header: readonly SiteEntry[]
}

const signedInEntry = ({ entry, workspace }: { readonly entry: SiteEntry; readonly workspace: string }): SiteEntry =>
  entry.signedIn === undefined ? entry : { ...entry, to: workspace }

export const signedInNavigation = (workspace: string): SiteNavigation => ({
  footer: FOOTER_NAVIGATION.map(({ key, links }) => ({ key, links: links.map((entry) => signedInEntry({ entry, workspace })) })),
  header: HEADER_NAVIGATION.map((entry) => signedInEntry({ entry, workspace })),
})
