import { noop } from "@tanstack/react-query"

import type { SiteNavigation } from "~/src/modules/_core/types/site-navigation"

import { useVisitorWorkspace } from "~/src/hooks/site/use-visitor-workspace"

import { siteNavigation } from "~/src/lib/navigation/site-navigation"

type WorkspaceHook = () => string | undefined

const WORKSPACE_HOOKS: readonly [...WorkspaceHook[], WorkspaceHook] = [useVisitorWorkspace, noop]

const [useWorkspace] = WORKSPACE_HOOKS

export const useSiteNavigation = (): SiteNavigation["visitorNavigation"] => {
  const workspace = useWorkspace()

  return siteNavigation(workspace)
}
