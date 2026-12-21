import { resolveConfig } from "vite-plus"
import { describe, expect, it, vi } from "vite-plus/test"

vi.mock(import("vite-plus"), async (importOriginal) => ({ ...(await importOriginal()), resolveConfig: vi.fn<typeof resolveConfig>() }))

describe("generate-routes", () => {
  it("resolves the build config once, which runs the router plugin that writes the route tree, without building", async () => {
    vi.resetModules()
    await import("~/src/platform/build/generate-routes")

    expect(resolveConfig).toHaveBeenCalledExactlyOnceWith({}, "build")
  })
})
