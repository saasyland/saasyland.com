import { ROUTES } from "../../routes.ts"
import { isUnderPath } from "../navigation/under-path.ts"

const WORKSPACES: readonly string[] = [ROUTES.ADMIN.INDEX, ROUTES.APP.INDEX]

const PATH_PARAM = "$"

export const workspaceOfPath = (path: string): string | undefined => WORKSPACES.find((parent) => isUnderPath({ parent, path }))

export const isWorkspaceRoute = (routeId: string): boolean => Boolean(workspaceOfPath(routeId))

export const isWorkspacePage = ({
  route: { fullPath },
  workspace,
}: {
  readonly route: { readonly fullPath: string }
  readonly workspace: string
}): boolean => isUnderPath({ parent: workspace, path: fullPath }) && !fullPath.includes(PATH_PARAM)
