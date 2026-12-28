import { describe, expect, it } from "vite-plus/test"

import { isWorkspacePage, isWorkspaceRoute } from "~/src/lib/account/workspace-routes"

import { ROUTES } from "~/src/routes"

describe(isWorkspaceRoute, () => {
  it.each([
    { routeId: ROUTES.ADMIN.INDEX, workspace: true },
    { routeId: `${ROUTES.ADMIN.INDEX}/`, workspace: true },
    { routeId: `${ROUTES.ADMIN.ORDERS.INDEX}/$orderId`, workspace: true },
    { routeId: `${ROUTES.ADMIN.NEWSLETTER.INDEX}_/compose`, workspace: true },
    { routeId: ROUTES.APP.INDEX, workspace: true },
    { routeId: `${ROUTES.APP.SETTINGS.INDEX}_/delete-account`, workspace: true },
    { routeId: "/administrators", workspace: false },
    { routeId: "/application", workspace: false },
    { routeId: "/_site/_marketing/courses/", workspace: false },
  ])("counts $routeId as a route of the console or the customer workspace: $workspace", ({ routeId, workspace }) => {
    expect(isWorkspaceRoute(routeId)).toBe(workspace)
  })
})

describe(isWorkspacePage, () => {
  it.each([
    { fullPath: ROUTES.ADMIN.INDEX, page: true },
    { fullPath: `${ROUTES.ADMIN.INDEX}/`, page: true },
    { fullPath: ROUTES.ADMIN.ORDERS.INDEX, page: true },
    { fullPath: `${ROUTES.ADMIN.ORDERS.INDEX}/$orderId`, page: false },
    { fullPath: "/administrators", page: false },
    { fullPath: ROUTES.APP.INDEX, page: false },
  ])("counts $fullPath as a console page whose code loads ahead: $page", ({ fullPath, page }) => {
    expect(isWorkspacePage({ route: { fullPath }, workspace: ROUTES.ADMIN.INDEX })).toBe(page)
  })
})
