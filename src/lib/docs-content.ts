import { docsPages } from "~/src/integrations/fumadocs/fumadocs.collections"

type CompiledDocsPage = NonNullable<ReturnType<typeof docsPages.getPage>>

export type CompiledDocsContent = Awaited<ReturnType<CompiledDocsPage["load"]>>

const loaded = new Map<string, CompiledDocsContent>()

export const loadDocsContent = (path: string): Promise<CompiledDocsContent> => {
  const page = docsPages.getPage(path)
  if (page === undefined) {
    throw new Error(`No compiled docs page at ${path}`)
  }

  return page.load()
}

export const loadedDocsContent = (path: string): CompiledDocsContent | undefined => loaded.get(path)

export const preloadDocsContent = async (path: string): Promise<void> => {
  loaded.set(path, await loadDocsContent(path))
}
