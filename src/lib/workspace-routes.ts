import { ROUTES } from "../routes.ts"

export const WORKSPACES = [ROUTES.ADMIN.INDEX, ROUTES.APP.INDEX] as const

export type Workspace = (typeof WORKSPACES)[number]

const PATH_PARAM = "$"

const isInWorkspace = (path: string, workspace: Workspace): boolean => path === workspace || path.startsWith(`${workspace}/`)

export const isWorkspaceRoute = (routeId: string): boolean => WORKSPACES.some((workspace) => isInWorkspace(routeId, workspace))

export const isWorkspacePage = (workspace: Workspace, { fullPath }: { readonly fullPath: string }): boolean =>
  isInWorkspace(fullPath, workspace) && !fullPath.includes(PATH_PARAM)
