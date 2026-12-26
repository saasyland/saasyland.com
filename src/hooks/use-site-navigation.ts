import { useMemo } from "react"

import { noop } from "@tanstack/react-query"

import { useVisitorWorkspace } from "~/src/hooks/use-visitor-workspace"

import { type SiteNavigation, siteNavigation } from "~/src/lib/navigation/site-navigation"

type WorkspaceHook = () => string | undefined

const WORKSPACE_HOOKS: readonly [...WorkspaceHook[], WorkspaceHook] = [useVisitorWorkspace, noop]

const [useWorkspace] = WORKSPACE_HOOKS

export const useSiteNavigation = (): SiteNavigation => {
  const workspace = useWorkspace()

  return useMemo(() => siteNavigation(workspace), [workspace])
}
