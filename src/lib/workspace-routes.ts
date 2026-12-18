import { ROUTES } from "../routes.ts"

const WORKSPACES = [ROUTES.ADMIN.INDEX, ROUTES.APP.INDEX] as const

export type Workspace = (typeof WORKSPACES)[number]

const PATH_PARAM = "$"

const isInWorkspace = ({ path, workspace }: { readonly path: string; readonly workspace: Workspace }): boolean =>
  path === workspace || path.startsWith(`${workspace}/`)

export const isWorkspaceRoute = (routeId: string): boolean => WORKSPACES.some((workspace) => isInWorkspace({ path: routeId, workspace }))

export const isWorkspacePage = ({
  route: { fullPath },
  workspace,
}: {
  readonly route: { readonly fullPath: string }
  readonly workspace: Workspace
}): boolean => isInWorkspace({ path: fullPath, workspace }) && !fullPath.includes(PATH_PARAM)
