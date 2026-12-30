import type * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { localizedUrl } from "~/src/lib/seo/seo"

import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { APP_URL } from "~/src/presentation/branding"

type Node = zod.infer<typeof e2eZodSchemas.record>

const STRUCTURED_DATA = /<script type="application\/ld\+json"[^>]*>(?<json>[^<]+)<\/script>/gu

export const structuredDataNodes = (html: string): Node[] =>
  Array.from(
    html.matchAll(STRUCTURED_DATA),
    ({ groups }) => e2eZodSchemas.structuredDataGraph.safeParse(JSON.parse(groups?.["json"] ?? "")).data?.["@graph"] ?? [],
  ).flat()

export const nodesOf = <TNode>({ nodes, schema }: { readonly nodes: readonly Node[]; readonly schema: zod.ZodType<TNode> }): TNode[] =>
  nodes.flatMap((node) => {
    const { data, success } = schema.safeParse(node)

    return success ? [data] : []
  })

export const breadcrumbTrails = (
  nodes: readonly Node[],
): {
  readonly item: string
  readonly name: string
}[][] =>
  nodesOf({ nodes, schema: e2eZodSchemas.breadcrumb }).map(({ itemListElement }) =>
    itemListElement.map(({ item, name }) => ({ item, name })),
  )

export const englishUrl = (pathname: string): string => localizedUrl({ baseUrl: APP_URL, locale: I18N.DEFAULT_LOCALE, pathname })
