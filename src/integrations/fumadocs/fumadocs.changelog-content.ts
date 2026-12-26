import { CHANGELOG_PAGES } from "virtual:changelog-pages"

import { loadOnce } from "~/src/lib/docs/load-once"

export type ChangelogContent = Awaited<ReturnType<(typeof CHANGELOG_PAGES)[string]>>

const pageImports = new Map(Object.entries(CHANGELOG_PAGES))
const loading = new Map<string, Promise<ChangelogContent>>()
const loaded = new Map<string, ChangelogContent>()

export const loadChangelogContent = (path: string): Promise<ChangelogContent> => {
  const importPage = pageImports.get(path)

  if (importPage) {
    return loadOnce({ cache: loading, load: importPage, name: path })
  }

  throw new Error(`No changelog page at ${path}`)
}

export const loadedChangelogContent = (path: string): ChangelogContent | undefined => loaded.get(path)

export const preloadChangelogContent = async (path: string): Promise<void> => {
  loaded.set(path, await loadChangelogContent(path))
}
