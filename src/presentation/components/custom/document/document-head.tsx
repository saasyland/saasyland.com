import type { JSX } from "react"

import { Asset, useRouter } from "@tanstack/react-router"

import { useHeadTags } from "~/src/hooks/browser/use-head-tags"

import { stripDependencyPreloads } from "~/src/lib/seo/module-preloads"

export const DocumentHead = (): JSX.Element[] => {
  const router = useRouter()
  const tags = useHeadTags()

  return stripDependencyPreloads({ manifest: router.ssr?.manifest, tags }).map((tag) => (
    <Asset {...tag} {...router.options.ssr} key={`tsr-meta-${JSON.stringify(tag)}`} />
  ))
}
