import { describe, expect, it } from "vite-plus/test"

import { isUnderPath } from "~/src/lib/navigation/under-path"

import { ROUTES } from "~/src/routes"

describe(isUnderPath, () => {
  it.each([
    { parent: ROUTES.ADMIN.INDEX, path: ROUTES.ADMIN.INDEX, under: true },
    { parent: ROUTES.ADMIN.INDEX, path: ROUTES.ADMIN.USERS.INDEX, under: true },
    { parent: ROUTES.ADMIN.INDEX, path: "/administrator", under: false },
    { parent: ROUTES.ADMIN.INDEX, path: "/app/admin", under: false },
  ])("says whether $path is $parent or a path below it", ({ parent, path, under }) => {
    expect(isUnderPath({ parent, path })).toBe(under)
  })
})
