import * as zod from "zod"

const STRUCTURED_DATA = /<script type="application\/ld\+json">(?<json>[^<]+)<\/script>/gu

const graphSchema = zod.object({ "@graph": zod.array(zod.unknown()) })

const breadcrumbSchema = zod.object({
  "@type": zod.literal("BreadcrumbList"),
  itemListElement: zod.array(zod.object({ item: zod.string(), name: zod.string() })),
})

export interface BreadcrumbItem {
  readonly item: string
  readonly name: string
}

export const structuredDataNodes = (html: string): unknown[] =>
  Array.from(html.matchAll(STRUCTURED_DATA), ({ groups }) => graphSchema.safeParse(JSON.parse(groups?.["json"] ?? "")).data?.["@graph"] ?? []).flat()

export const nodesOf = <TNode>(nodes: readonly unknown[], schema: zod.ZodType<TNode>): TNode[] =>
  nodes.flatMap((node) => {
    const { data } = schema.safeParse(node)

    return data === undefined ? [] : [data]
  })

export const breadcrumbTrails = (nodes: readonly unknown[]): BreadcrumbItem[][] =>
  nodesOf(nodes, breadcrumbSchema).map(({ itemListElement }) => itemListElement.map(({ item, name }) => ({ item, name })))
