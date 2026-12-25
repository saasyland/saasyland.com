import type { SortedResult } from "fumadocs-core/search"
import { create, getByID, load, search } from "zbsearch"
import * as zod from "zod"

const DEFAULT_LIMIT = 60
const PASSAGES_PER_PAGE = 8
const PAGE_RESULT = "page"

const exportedIndexSchema = zod.looseObject({
  docs: zod.unknown(),
  index: zod.unknown(),
  internalDocumentIDStore: zod.unknown(),
  language: zod.literal("multilingual"),
  pinning: zod.unknown(),
  sorting: zod.unknown(),
})

const resultSchema = zod.object({
  breadcrumbs: zod.array(zod.string()).exactOptional(),
  content: zod.string(),
  id: zod.string(),
  table: zod.string().exactOptional(),
  type: zod.enum(["heading", PAGE_RESULT, "text"]),
  url: zod.string(),
})

export const openSearchIndex = (exported: unknown) => {
  const index = create({ schema: { content: "string", page_id: "string" } })
  load(index, exportedIndexSchema.parse(exported))

  return index
}

export type SearchIndex = ReturnType<typeof openSearchIndex>

export const searchIndex = async ({
  index,
  limit = DEFAULT_LIMIT,
  query,
}: {
  readonly index: SearchIndex
  readonly limit?: number
  readonly query: string
}): Promise<SortedResult[]> => {
  const { groups = [] } = await search(index, {
    groupBy: { maxResult: PASSAGES_PER_PAGE, properties: ["page_id"] },
    limit,
    properties: ["content"],
    term: query,
  })

  return groups
    .flatMap(({ result, values: [pageId] }) => {
      const page = getByID(index, zod.string().parse(pageId))
      const passages = result.flatMap(({ document }) => (document["type"] === PAGE_RESULT ? [] : [document]))

      return zod.array(resultSchema).parse([page, ...passages])
    })
    .slice(0, limit)
}
