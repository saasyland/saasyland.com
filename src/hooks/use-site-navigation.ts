import { useMemo } from "react"

import { noop } from "@tanstack/react-query"

import { useVisitorWorkspace } from "~/src/hooks/use-visitor-workspace"

import { type SiteNavigation, siteNavigation } from "~/src/lib/site-navigation"

const WORKSPACE_HOOKS: readonly (() => string | undefined)[] = [useVisitorWorkspace]

const [useWorkspace = noop]: readonly (() => string | undefined)[] = WORKSPACE_HOOKS

export const useSiteNavigation = (): SiteNavigation => {
  const workspace = useWorkspace()

  return useMemo(() => siteNavigation(workspace), [workspace])
}
