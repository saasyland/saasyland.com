import { type AdvancedIndex, createSearchAPI } from "fumadocs-core/search/server"

import { fumadocsZodSchemas } from "~/src/integrations/fumadocs/fumadocs.zod"

export const exportedSearchIndex = async (pages: readonly Pick<AdvancedIndex, "title" | "url">[]) =>
  fumadocsZodSchemas.exportedIndex.parse(
    await createSearchAPI("advanced", {
      indexes: pages.map(({ title, url }) => ({
        breadcrumbs: [],
        description: "",
        id: url,
        structuredData: { contents: [], headings: [] },
        title,
        url,
      })),
    }).export(),
  )
