import * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

const HEAD_END = "</head>"
const TAG = /<(?<tag>link|meta)\b(?<attributes>[^>]*)>/giu
const ATTRIBUTE = /(?<![\w:-])(?<name>[\w:-]+)="(?<value>[^"]*)"/gu
const DOCUMENT_LANGUAGE = /<html\b[^>]*\blang="(?<lang>[^"]+)"/u
const DOCUMENT_TITLE = /<title>(?<documentTitle>[^<]*)<\/title>/u

const TAG_NAME = {
  LINK: "link",
  META: "meta",
} as const

const REL = {
  ALTERNATE: "alternate",
  CANONICAL: "canonical",
} as const

const unescape = (value: string): string =>
  value.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&#x27;", "'").replaceAll("&amp;", "&")

const tagSchema = zod.object({ attributes: zod.string(), tag: zod.string().toLowerCase() })
const attributeSchema = zod.object({ name: zod.string().toLowerCase(), value: zod.string().transform(unescape) })

const alternateSchema = zod.object({ href: zod.url(), hreflang: zod.string() })

const pageHeadSchema = zod.object({
  alternates: zod.array(alternateSchema),
  author: zod.string().optional(),
  canonical: zod.url(),
  description: zod.string().optional(),
  documentTitle: zod.string().transform(unescape),
  image: zod.url(),
  lang: zod.enum(I18N.SUPPORTED_LOCALES),
  modified: zod.iso.datetime().optional(),
  published: zod.iso.datetime().optional(),
  robots: zod.string().optional(),
  section: zod.string().optional(),
  tags: zod.array(zod.string()),
  title: zod.string(),
})

export type PageHead = zod.infer<typeof pageHeadSchema>

interface HeadTag {
  readonly attributes: ReadonlyMap<string, string>
  readonly tag: string
}

const readTag = ({ groups }: RegExpExecArray): HeadTag => {
  const { attributes, tag } = tagSchema.parse(groups)

  return {
    attributes: new Map(
      Array.from(attributes.matchAll(ATTRIBUTE), (match) => {
        const { name, value } = attributeSchema.parse(match.groups)

        return [name, value]
      }),
    ),
    tag,
  }
}

export const readPageHead = (html: string): PageHead => {
  const head = html.slice(0, html.indexOf(HEAD_END))
  const tags = Array.from(head.matchAll(TAG), readTag)
  const links = (rel: string) => tags.filter(({ attributes, tag }) => tag === TAG_NAME.LINK && attributes.get("rel") === rel)
  const contents = (key: string): (string | undefined)[] =>
    tags
      .filter(({ attributes, tag }) => tag === TAG_NAME.META && (attributes.get("property") ?? attributes.get("name")) === key)
      .map(({ attributes }) => attributes.get("content"))
  const content = (key: string): string | undefined => {
    const [firstContent] = contents(key)

    return firstContent
  }
  const [canonical] = links(REL.CANONICAL)

  return pageHeadSchema.parse({
    ...DOCUMENT_LANGUAGE.exec(html)?.groups,
    ...DOCUMENT_TITLE.exec(head)?.groups,
    alternates: links(REL.ALTERNATE)
      .filter(({ attributes }) => attributes.has("hreflang"))
      .map(({ attributes }) => ({ href: attributes.get("href"), hreflang: attributes.get("hreflang") })),
    author: content("author"),
    canonical: canonical?.attributes.get("href"),
    description: content("description"),
    image: content("og:image"),
    modified: content("article:modified_time"),
    published: content("article:published_time"),
    robots: content("robots"),
    section: content("article:section"),
    tags: contents("article:tag"),
    title: content("og:title"),
  })
}
