import { afterEach, expect, it, vi } from "vite-plus/test"

const ENTRY_MODULES = [
  { load: () => import("~/src/lib/seo"), name: "src/lib/seo.ts" },
  { load: () => import("~/src/integrations/use-intl/i18n.paths"), name: "src/integrations/use-intl/i18n.paths.ts" },
  { load: () => import("react-aria-components"), name: "react-aria-components" },
] as const

afterEach(() => {
  vi.unstubAllGlobals()
})

it.each(ENTRY_MODULES)("loading $name creates no Intl object", async ({ load }) => {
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

  expect(reads).toStrictEqual([])
})
