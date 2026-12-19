import { use } from "react"

import { type CompiledDocsContent, loadDocsContent, loadedDocsContent } from "~/src/lib/docs-content"

export const useDocsContent = (path: string): CompiledDocsContent => loadedDocsContent(path) ?? use(loadDocsContent(path))
