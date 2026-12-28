import { docsPages } from "~/src/integrations/fumadocs/fumadocs.collections"
import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"

const loaded = new Map<string, Fumadocs["docsContent"]>()

export const loadDocsContent = (path: string): Promise<Fumadocs["docsContent"]> => {
  const page = docsPages.getPage(path)
  if (page) {
    return page.load()
  }

  throw new Error(`No compiled docs page at ${path}`)
}

export const loadedDocsContent = (path: string): Fumadocs["docsContent"] | undefined => loaded.get(path)

export const preloadDocsContent = async (path: string): Promise<void> => {
  loaded.set(path, await loadDocsContent(path))
}
