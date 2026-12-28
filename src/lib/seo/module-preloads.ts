import type { Manifest, RouterManagedTag } from "@tanstack/react-router"

import { PRELOAD } from "~/src/modules/_core/constants/preload"
import { seoZodSchemas } from "~/src/modules/_core/zod/seo"

const entryScriptsOf = (manifest: Manifest | undefined): Set<string> =>
  new Set(
    Object.values(manifest?.routes ?? {})
      .flatMap((route) => route.scripts ?? [])
      .flatMap(({ attrs }) => {
        const script = seoZodSchemas.scriptSource.safeParse(attrs)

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
    const preload = seoZodSchemas.modulePreload.safeParse(tag.attrs)

    if (!preload.success) {
      return [tag]
    }

    if (entryScripts.has(preload.data.href)) {
      return [{ ...tag, attrs: { ...tag.attrs, fetchPriority: PRELOAD.ENTRY_PRIORITY } }]
    }

    return []
  })
}
