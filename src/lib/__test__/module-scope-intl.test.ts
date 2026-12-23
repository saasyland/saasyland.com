import { Button } from "react-aria-components"
import { afterAll, expect, it, vi } from "vite-plus/test"

import { isSupportedLocale } from "~/src/integrations/use-intl/i18n.paths"

import { isNoindexRoute } from "~/src/lib/seo"

const intlReads = vi.hoisted(() => {
  const reads: string[] = []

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

  return reads
})

const READS_WHILE_LOADING = [...intlReads]

afterAll(() => {
  vi.unstubAllGlobals()
})

it("loading src/lib/seo.ts, src/integrations/use-intl/i18n.paths.ts and react-aria-components creates no Intl object", () => {
  expect([Button, isNoindexRoute, isSupportedLocale]).toStrictEqual([expect.any(Object), expect.any(Function), expect.any(Function)])
  expect(READS_WHILE_LOADING).toStrictEqual([])
})
