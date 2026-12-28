import { CHANGELOG_PAGES } from "virtual:changelog-pages"

import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"

import { loadOnce } from "~/src/lib/docs/load-once"

const pageImports = new Map(Object.entries(CHANGELOG_PAGES))
const loading = new Map<string, Promise<Fumadocs["changelogContent"]>>()
const loaded = new Map<string, Fumadocs["changelogContent"]>()

export const loadChangelogContent = (path: string): Promise<Fumadocs["changelogContent"]> => {
  const importPage = pageImports.get(path)

  if (importPage) {
    return loadOnce({ cache: loading, load: importPage, name: path })
  }

  throw new Error(`No changelog page at ${path}`)
}

export const loadedChangelogContent = (path: string): Fumadocs["changelogContent"] | undefined => loaded.get(path)

export const preloadChangelogContent = async (path: string): Promise<void> => {
  loaded.set(path, await loadChangelogContent(path))
}
