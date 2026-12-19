import { CHANGELOG_PAGES } from "virtual:changelog-pages"

export type ChangelogContent = Awaited<ReturnType<(typeof CHANGELOG_PAGES)[string]>>

const pageImports = new Map(Object.entries(CHANGELOG_PAGES))
const loading = new Map<string, Promise<ChangelogContent>>()
const loaded = new Map<string, ChangelogContent>()

export const loadChangelogContent = (path: string): Promise<ChangelogContent> => {
  const started = loading.get(path) ?? pageImports.get(path)?.()
  if (started === undefined) {
    throw new Error(`No changelog page at ${path}`)
  }

  loading.set(path, started)

  return started
}

export const loadedChangelogContent = (path: string): ChangelogContent | undefined => loaded.get(path)

export const preloadChangelogContent = async (path: string): Promise<void> => {
  loaded.set(path, await loadChangelogContent(path))
}
