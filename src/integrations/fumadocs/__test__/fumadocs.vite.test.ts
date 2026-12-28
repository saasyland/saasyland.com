import { describe, expect, it, vi } from "vite-plus/test"

import { fumadocsVitePlugins } from "~/src/integrations/fumadocs/fumadocs.vite"

const fumadocsMdx = vi.hoisted(() => vi.fn<() => { name: string }[]>(() => [{ name: "fumadocs-mdx" }]))

vi.mock(import("fumadocs-mdx/vite"), () => ({ fumadocsMdx }))

describe(fumadocsVitePlugins, () => {
  it("compiles the MDX content with the Fumadocs configuration, without the macro API", async () => {
    await expect(fumadocsVitePlugins()).resolves.toStrictEqual([[{ name: "fumadocs-mdx" }]])
    expect(fumadocsMdx).toHaveBeenCalledExactlyOnceWith({
      configPath: "./src/integrations/fumadocs/fumadocs.config.ts",
      macro: false,
    })
  })
})
