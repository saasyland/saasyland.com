import type * as zod from "zod"

import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import type { SEO } from "~/src/modules/_core/constants/seo"
import type { buildZodSchemas } from "~/src/modules/_core/zod/build"

export interface Seo {
  breadcrumb: { readonly name: string; readonly pathname: string }
  builtHead: zod.infer<typeof buildZodSchemas.pageHead>
  pageAuthor: {
    readonly name: string
    readonly pathname: string
  }
  pageDates: {
    readonly dateOf: (page: { readonly locale: I18n["locale"]; readonly pathname: string }) => string
  }
  pageHead: {
    readonly author?: Seo["pageAuthor"]
    readonly dates?: Seo["postDates"]
    readonly description?: string
    readonly image?: Seo["shareImage"]
    readonly isNoindex?: boolean
    readonly locale?: I18n["locale"]
    readonly markdown?: string
    readonly pathname: string
    readonly section?: string
    readonly sequence?: Seo["pageSequence"]
    readonly title?: string
    readonly type?: (typeof SEO.OPEN_GRAPH_TYPE)[keyof typeof SEO.OPEN_GRAPH_TYPE]
  }
  pageSequence: {
    readonly next?: string
    readonly previous?: string
  }
  pageSnippet: Seo["searchSnippet"] & {
    readonly page: string
  }
  postDates: Readonly<{
    date: string | Date
    updated?: string | Date
  }>
  searchSnippet: {
    readonly description: string | undefined
    readonly label: string
    readonly locale: I18n["locale"]
    readonly title: string
  }
  shareImage: {
    readonly alt: string
    readonly height: number
    readonly path: string
    readonly type: string
    readonly width: number
  }
  sitemapPage: Pick<Seo["builtHead"], "alternates" | "canonical"> & {
    readonly modified: string
  }
  structuredData: Readonly<Record<string, boolean | number | object | string | undefined>>
  webPage: {
    readonly about?: readonly Seo["structuredData"][]
    readonly breadcrumb: string
    readonly description: string
    readonly locale: I18n["locale"]
    readonly mainEntity?: Seo["structuredData"]
    readonly parents?: readonly Seo["breadcrumb"][]
    readonly pathname: string
    readonly title: string
    readonly type?: (typeof SEO.WEB_PAGE_TYPE)[keyof typeof SEO.WEB_PAGE_TYPE]
  }
}
