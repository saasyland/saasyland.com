import { Asset, useRouter, useTags } from "@tanstack/react-router"

import { stripDependencyPreloads } from "~/src/lib/module-preloads"

export const DocumentHead = () => {
  const router = useRouter()
  const tags = useTags()

  return stripDependencyPreloads(tags, router.ssr?.manifest).map((tag) => (
    <Asset {...tag} {...router.options.ssr} key={`tsr-meta-${JSON.stringify(tag)}`} />
  ))
}
