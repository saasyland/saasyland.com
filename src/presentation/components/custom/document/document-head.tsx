import type { JSX } from "react"

import { Asset, useRouter, useTags } from "@tanstack/react-router"

import { stripDependencyPreloads } from "~/src/lib/seo/module-preloads"

export const DocumentHead = (): JSX.Element[] => {
  const router = useRouter()
  const tags = useTags()

  return stripDependencyPreloads({ manifest: router.ssr?.manifest, tags }).map((tag) => (
    <Asset {...tag} {...router.options.ssr} key={`tsr-meta-${JSON.stringify(tag)}`} />
  ))
}
