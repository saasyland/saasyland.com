import { useMemo } from "react"

import { noop } from "@tanstack/react-query"

import { useVisitorWorkspace } from "~/src/hooks/use-visitor-workspace"

import { FOOTER_NAVIGATION, HEADER_NAVIGATION } from "~/src/data/navigation"
import type { FooterNavigationColumn, SiteEntry } from "~/src/data/navigation.constants"

interface SiteNavigation {
  readonly footer: readonly FooterNavigationColumn[]
  readonly header: readonly SiteEntry[]
}

const WORKSPACE_HOOKS: readonly (() => string | undefined)[] = [useVisitorWorkspace]

const [useWorkspace = noop]: readonly (() => string | undefined)[] = WORKSPACE_HOOKS

const SIGNED_OUT_NAVIGATION: SiteNavigation = { footer: FOOTER_NAVIGATION, header: HEADER_NAVIGATION }

const signedInEntry = ({ entry, workspace }: { readonly entry: SiteEntry; readonly workspace: string }): SiteEntry =>
  entry.signedIn === undefined ? entry : { ...entry, to: workspace }

const signedInNavigation = (workspace: string): SiteNavigation => ({
  footer: FOOTER_NAVIGATION.map(({ key, links }) => ({ key, links: links.map((link) => signedInEntry({ entry: link, workspace })) })),
  header: HEADER_NAVIGATION.map((entry) => signedInEntry({ entry, workspace })),
})

export const useSiteNavigation = (): SiteNavigation => {
  const workspace = useWorkspace()

  return useMemo(() => (workspace === undefined ? SIGNED_OUT_NAVIGATION : signedInNavigation(workspace)), [workspace])
}
