import { use } from "react"

import { type ChangelogContent, loadChangelogContent, loadedChangelogContent } from "~/src/lib/changelog-content"

export const useChangelogContent = (path: string): ChangelogContent => loadedChangelogContent(path) ?? use(loadChangelogContent(path))
