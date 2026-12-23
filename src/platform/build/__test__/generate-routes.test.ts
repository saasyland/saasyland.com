import { resolveConfig } from "vite-plus"
import { describe, expect, it, vi } from "vite-plus/test"

import { generateRoutes } from "~/src/platform/build/generate-routes"

vi.mock(import("vite-plus"), async (importOriginal) => ({ ...(await importOriginal()), resolveConfig: vi.fn<typeof resolveConfig>() }))

describe("generate-routes", () => {
  it("resolves the build config once when it runs, which runs the router plugin that writes the route tree, without building", async () => {
    await generateRoutes({ meta: { main: true } })

    expect(resolveConfig).toHaveBeenCalledExactlyOnceWith({}, "build")
  })

  it("resolves nothing when another module imports it", async () => {
    await generateRoutes({ meta: { main: false } })

    expect(resolveConfig).not.toHaveBeenCalled()
  })
})
