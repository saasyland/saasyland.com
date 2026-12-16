import { afterEach, expect, it, vi } from "vite-plus/test"

const ENTRY_MODULES = [
  { load: () => import("~/src/lib/seo"), name: "src/lib/seo.ts" },
  { load: () => import("~/src/integrations/use-intl/i18n.paths"), name: "src/integrations/use-intl/i18n.paths.ts" },
] as const

const REACT_ARIA_COLD_LOAD_TIMEOUT_MS = 20_000

afterEach(() => {
  vi.unstubAllGlobals()
})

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

it.each(ENTRY_MODULES)("loading $name creates no Intl object", async ({ load }) => {
  expect(await intlReadsWhileLoading(load)).toStrictEqual([])
})

it(
  "loading react-aria-components creates no Intl object",
  async () => {
    expect(await intlReadsWhileLoading(() => import("react-aria-components"))).toStrictEqual([])
  },
  REACT_ARIA_COLD_LOAD_TIMEOUT_MS,
)
