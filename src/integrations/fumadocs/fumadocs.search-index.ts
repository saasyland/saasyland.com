import type { SortedResult } from "fumadocs-core/search"
import { create, getByID, load, search } from "zbsearch"

import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { fumadocsZodSchemas } from "~/src/integrations/fumadocs/fumadocs.zod"

export const openSearchIndex = (exported: string) => {
  const index = create({ schema: { content: "string", page_id: "string" } })
  load(index, fumadocsZodSchemas.exportedIndex.parse(JSON.parse(exported)))

  return index
}

export const searchIndex = async ({
  index,
  limit = FUMADOCS.SEARCH.RESULT_LIMIT,
  query,
}: {
  readonly index: ReturnType<typeof openSearchIndex>
  readonly limit?: number
  readonly query: string
}): Promise<SortedResult[]> => {
  const { groups = [] } = await search(index, {
    groupBy: { maxResult: FUMADOCS.SEARCH.PASSAGES_PER_PAGE, properties: ["page_id"] },
    limit,
    properties: ["content"],
    term: query,
  })

  return groups
    .flatMap(({ result, values: [pageId] }) => {
      const page = getByID(index, fumadocsZodSchemas.pageId.parse(pageId))
      const passages = result.flatMap(({ document }) => (document["type"] === FUMADOCS.SEARCH.PAGE_RESULT ? [] : [document]))

      return fumadocsZodSchemas.results.parse([page, ...passages])
    })
    .slice(0, limit)
}
