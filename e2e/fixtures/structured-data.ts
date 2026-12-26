import * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { localizedUrl } from "~/src/lib/seo/seo"

import { APP_URL } from "~/src/presentation/branding"

const STRUCTURED_DATA = /<script type="application\/ld\+json"[^>]*>(?<json>[^<]+)<\/script>/gu

const graphSchema = zod.object({ "@graph": zod.array(zod.unknown()) })

const breadcrumbItemSchema = zod.object({ item: zod.string(), name: zod.string() })

const breadcrumbSchema = zod.object({
  "@type": zod.literal("BreadcrumbList"),
  itemListElement: zod.array(breadcrumbItemSchema),
})

export interface BreadcrumbItem {
  readonly item: string
  readonly name: string
}

export const structuredDataNodes = (html: string): unknown[] =>
  Array.from(
    html.matchAll(STRUCTURED_DATA),
    ({ groups }) => graphSchema.safeParse(JSON.parse(groups?.["json"] ?? "")).data?.["@graph"] ?? [],
  ).flat()

export const nodesOf = <TNode>({ nodes, schema }: { readonly nodes: readonly unknown[]; readonly schema: zod.ZodType<TNode> }): TNode[] =>
  nodes.flatMap((node) => {
    const { data, success } = schema.safeParse(node)

    return success ? [data] : []
  })

export const breadcrumbTrails = (nodes: readonly unknown[]): BreadcrumbItem[][] =>
  nodesOf({ nodes, schema: breadcrumbSchema }).map(({ itemListElement }) => itemListElement.map(({ item, name }) => ({ item, name })))

export const englishUrl = (pathname: string): string => localizedUrl({ baseUrl: APP_URL, locale: I18N.DEFAULT_LOCALE, pathname })
