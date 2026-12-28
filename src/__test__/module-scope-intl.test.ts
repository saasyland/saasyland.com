import { describe, expect, it, vi } from "vite-plus/test"

const ENTRY_MODULES = [
  { load: () => import("~/src/lib/seo/seo"), name: "src/lib/seo/seo.ts" },
  { load: () => import("~/src/integrations/use-intl/i18n.paths"), name: "src/integrations/use-intl/i18n.paths.ts" },
] as const

const REACT_ARIA_COLD_LOAD_TIMEOUT_MS = 20_000

const intlReadsWhileLoading = async (load: () => Promise<unknown>) => {
  const reads: string[] = []

  vi.resetModules()
  vi.stubGlobal(
    "Intl",
    new Proxy(Intl, {
      get: (target, key) => {
        const value: unknown = Reflect.get(target, key)

        reads.push(String(key))

        return value
      },
    }),
  )

  await load()

  return reads
}

describe("the entry modules", () => {
  it.each(ENTRY_MODULES)("loading $name creates no Intl object", async ({ load }) => {
    await expect(intlReadsWhileLoading(load)).resolves.toStrictEqual([])
  })

  it(
    "loading react-aria-components creates no Intl object",
    async () => {
      await expect(intlReadsWhileLoading(() => import("react-aria-components"))).resolves.toStrictEqual([])
    },
    REACT_ARIA_COLD_LOAD_TIMEOUT_MS,
  )
})
