import { describe, expect, it } from "vite-plus/test"

import { isUnderPath } from "~/src/lib/navigation/under-path"

describe(isUnderPath, () => {
  it.each([
    { parent: "/admin", path: "/admin", under: true },
    { parent: "/admin", path: "/admin/users", under: true },
    { parent: "/admin", path: "/administrator", under: false },
    { parent: "/admin", path: "/app/admin", under: false },
  ])("says whether $path is $parent or a path below it", ({ parent, path, under }) => {
    expect(isUnderPath({ parent, path })).toBe(under)
  })
})
