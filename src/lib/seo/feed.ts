import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { deLocalizePathname, localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { BLOG } from "~/src/modules/_core/constants/blog"
import { HTTP } from "~/src/modules/_core/constants/http"
import type { Seo } from "~/src/modules/_core/types/seo"

import { buildTitle } from "~/src/lib/seo/seo"
import { escapeXml, optionalLine } from "~/src/lib/seo/sitemap"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const ATOM_NAMESPACE = "http://www.w3.org/2005/Atom"
const DUBLIN_CORE_NAMESPACE = "http://purl.org/dc/elements/1.1/"
const POST_PREFIX = `${ROUTES.BLOG.INDEX}/`
const ARCHIVE_PREFIX = `${POST_PREFIX}${BLOG.ARCHIVE.PAGE_SEGMENT}/`

type FeedPost = Seo["builtHead"] & {
  readonly published: string
}

export const blogFeedPath = (locale: I18n["locale"]): string => localizePathname({ locale, pathname: ROUTES.BLOG.FEED })

const blogFeedUrl = (locale: I18n["locale"]): string => `${APP_URL}${blogFeedPath(locale)}`

export const blogFeedLink = ({ locale, title }: { readonly locale: I18n["locale"]; readonly title: string }) => ({
  href: blogFeedUrl(locale),
  rel: "alternate",
  title: buildTitle({ locale, title }),
  type: HTTP.CONTENT_TYPE.RSS,
})

const pathOf = ({ canonical }: Pick<Seo["builtHead"], "canonical">): string => deLocalizePathname(new URL(canonical).pathname)

const toFeedPost = (page: Seo["builtHead"]): FeedPost => {
  const { published } = page

  if (published) {
    return { ...page, published }
  }

  throw new Error(`${page.canonical} is a blog post without an article:published_time, so the feed cannot date it.`)
}

const toRfc822 = (date: string): string => new Date(date).toUTCString()

const itemXml = ({ author, ...post }: FeedPost): string =>
  [
    "    <item>",
    `      <title>${escapeXml(post.title)}</title>`,
    `      <link>${escapeXml(post.canonical)}</link>`,
    `      <guid isPermaLink="true">${escapeXml(post.canonical)}</guid>`,
    `      <pubDate>${toRfc822(post.published)}</pubDate>`,
    ...optionalLine({ line: (name) => `      <dc:creator>${escapeXml(name)}</dc:creator>`, value: author }),
    ...post.tags.map((tag) => `      <category>${escapeXml(tag)}</category>`),
    `      <description>${escapeXml(post.description ?? "")}</description>`,
    "    </item>",
  ].join("\n")

const buildFeed = ({
  index,
  locale,
  posts,
}: {
  readonly index: Seo["builtHead"]
  readonly locale: I18n["locale"]
  readonly posts: readonly FeedPost[]
}): string => {
  const [newest] = posts.map((post) => post.modified ?? post.published).toSorted((first, second) => second.localeCompare(first))

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<rss version="2.0" xmlns:atom="${ATOM_NAMESPACE}" xmlns:dc="${DUBLIN_CORE_NAMESPACE}">`,
    "  <channel>",
    `    <title>${escapeXml(buildTitle({ locale, title: index.title }))}</title>`,
    `    <link>${escapeXml(index.canonical)}</link>`,
    `    <description>${escapeXml(index.description ?? "")}</description>`,
    `    <language>${locale}</language>`,
    `    <atom:link href="${escapeXml(blogFeedUrl(locale))}" rel="self" type="${HTTP.CONTENT_TYPE.RSS}"/>`,
    ...optionalLine({ line: (date) => `    <lastBuildDate>${toRfc822(date)}</lastBuildDate>`, value: newest }),
    ...posts.toSorted((first, second) => second.published.localeCompare(first.published)).map((post) => itemXml(post)),
    "  </channel>",
    "</rss>",
    "",
  ].join("\n")
}

export const buildBlogFeeds = (
  pages: readonly Seo["builtHead"][],
): {
  readonly path: string
  readonly xml: string
}[] =>
  I18N.SUPPORTED_LOCALES.map((locale) => {
    const own = pages.filter(({ lang }) => lang === locale)
    const index = own.find((page) => pathOf(page) === ROUTES.BLOG.INDEX)

    if (index) {
      const posts = own
        .filter((page) => pathOf(page).startsWith(POST_PREFIX) && !pathOf(page).startsWith(ARCHIVE_PREFIX))
        .map((page) => toFeedPost(page))

      return { path: blogFeedPath(locale), xml: buildFeed({ index, locale, posts }) }
    }

    throw new Error(`No ${locale} blog index is listed, so its blog feed would have no channel.`)
  })
