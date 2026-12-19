import { useMemo } from "react"

import { noop } from "@tanstack/react-query"

import { useVisitorWorkspace } from "~/src/hooks/use-visitor-workspace"

import { FOOTER_NAVIGATION, HEADER_NAVIGATION } from "~/src/data/navigation"

import { type SiteNavigation, signedInNavigation } from "~/src/lib/site-navigation"

const WORKSPACE_HOOKS: readonly (() => string | undefined)[] = [useVisitorWorkspace]

const [useWorkspace = noop]: readonly (() => string | undefined)[] = WORKSPACE_HOOKS

const SIGNED_OUT_NAVIGATION: SiteNavigation = { footer: FOOTER_NAVIGATION, header: HEADER_NAVIGATION }

export const useSiteNavigation = (): SiteNavigation => {
  const workspace = useWorkspace()

  return useMemo(() => (workspace === undefined ? SIGNED_OUT_NAVIGATION : signedInNavigation(workspace)), [workspace])
}
