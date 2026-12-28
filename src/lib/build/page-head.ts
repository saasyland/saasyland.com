import type { Seo } from "~/src/modules/_core/types/seo"
import { buildZodSchemas } from "~/src/modules/_core/zod/build"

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

const readTag = ({ groups }: RegExpExecArray) => {
  const { attributes, tag } = buildZodSchemas.tag.parse(groups)

  return {
    attributes: new Map(
      Array.from(attributes.matchAll(ATTRIBUTE), (match) => {
        const { name, value } = buildZodSchemas.attribute.parse(match.groups)

        return [name, value]
      }),
    ),
    tag,
  }
}

export const readPageHead = (html: string): Seo["builtHead"] => {
  const head = html.slice(0, html.indexOf(HEAD_END))
  const tags = Array.from(head.matchAll(TAG), readTag)
  const links = (rel: string) => tags.filter(({ attributes, tag }) => tag === TAG_NAME.LINK && attributes.get("rel") === rel)
  const contents = (key: string): (string | undefined)[] =>
    tags
      .filter(({ attributes, tag }) => tag === TAG_NAME.META && (attributes.get("property") ?? attributes.get("name")) === key)
      .map(({ attributes }) => attributes.get("content"))
  const content = (key: string): string | undefined => {
    const [value] = contents(key)

    return value
  }
  const [canonical] = links(REL.CANONICAL)

  return buildZodSchemas.pageHead.parse({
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
