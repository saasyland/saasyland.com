import type { Manifest, RouterManagedTag } from "@tanstack/react-router"
import * as zod from "zod"

import { ENTRY_PRELOAD_PRIORITY, MODULE_PRELOAD } from "~/src/modules/_core/constants/preload"

const modulePreloadSchema = zod.object({ href: zod.string(), rel: zod.literal(MODULE_PRELOAD) })

const scriptSourceSchema = zod.object({ src: zod.string() })

const entryScriptsOf = (manifest: Manifest | undefined): Set<string> =>
  new Set(
    Object.values(manifest?.routes ?? {})
      .flatMap((route) => route.scripts ?? [])
      .flatMap(({ attrs }) => {
        const script = scriptSourceSchema.safeParse(attrs)

        return script.success ? [script.data.src] : []
      }),
  )

export const stripDependencyPreloads = ({
  manifest,
  tags,
}: {
  readonly manifest: Manifest | undefined
  readonly tags: readonly RouterManagedTag[]
}): RouterManagedTag[] => {
  const entryScripts = entryScriptsOf(manifest)

  return tags.flatMap((tag) => {
    const preload = modulePreloadSchema.safeParse(tag.attrs)

    if (!preload.success) {
      return [tag]
    }

    if (!entryScripts.has(preload.data.href)) {
      return []
    }

    return [{ ...tag, attrs: { ...tag.attrs, fetchPriority: ENTRY_PRELOAD_PRIORITY } }]
  })
}
