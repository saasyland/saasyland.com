import { ROUTES } from "../../routes.ts"
import { isUnderPath } from "../navigation/under-path.ts"

const WORKSPACES = [ROUTES.ADMIN.INDEX, ROUTES.APP.INDEX] as const

export type Workspace = (typeof WORKSPACES)[number]

const PATH_PARAM = "$"

export const isWorkspaceRoute = (routeId: string): boolean =>
  WORKSPACES.some((workspace) => isUnderPath({ parent: workspace, path: routeId }))

export const isWorkspacePage = ({
  route: { fullPath },
  workspace,
}: {
  readonly route: { readonly fullPath: string }
  readonly workspace: Workspace
}): boolean => isUnderPath({ parent: workspace, path: fullPath }) && !fullPath.includes(PATH_PARAM)
