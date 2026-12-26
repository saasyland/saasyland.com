import { use } from "react"

import { type ChangelogContent, loadChangelogContent, loadedChangelogContent } from "~/src/integrations/fumadocs/fumadocs.changelog-content"

export const useChangelogContent = (path: string): ChangelogContent => loadedChangelogContent(path) ?? use(loadChangelogContent(path))
