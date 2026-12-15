import { useEffect } from "react"

import { type AnyRouter, Asset, type RouterManagedTag, useHydrated, useRouter, useTags } from "@tanstack/react-router"
import { DEV_STYLES_ATTR } from "@tanstack/router-core"

import { stripDependencyPreloads } from "~/src/lib/module-preloads"

const renderTags = (router: AnyRouter, tags: readonly RouterManagedTag[]) =>
  stripDependencyPreloads(tags, router.ssr?.manifest).map((tag) => (
    <Asset {...tag} {...router.options.ssr} key={`tsr-meta-${JSON.stringify(tag)}`} />
  ))

const isDevStylesheet = (tag: RouterManagedTag): boolean => tag.tag === "link" && tag.attrs?.[DEV_STYLES_ATTR] === true

const RemoveDevStylesheets = (): false => {
  useEffect(() => {
    for (const link of document.querySelectorAll(`link[${DEV_STYLES_ATTR}]`)) {
      link.remove()
    }
  }, [])

  return false
}

const DevelopmentHead = () => {
  const router = useRouter()
  const tags = useTags()
  const hydrated = useHydrated()

  return (
    <>
      {renderTags(router, hydrated ? tags.filter((tag) => !isDevStylesheet(tag)) : tags)}
      {hydrated && <RemoveDevStylesheets />}
    </>
  )
}

const ProductionHead = () => {
  const router = useRouter()
  const tags = useTags()

  return renderTags(router, tags)
}

export const DocumentHead = import.meta.env.DEV ? DevelopmentHead : ProductionHead
