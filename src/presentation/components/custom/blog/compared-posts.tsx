import type { JSX } from "react"

import { queryOptions, useSuspenseQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { useTranslations } from "use-intl/react"
import { loadBlogIndex } from "virtual:content-indexes"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { BLOG_TAG } from "~/src/data/blog"

import { formatPostText } from "~/src/lib/post-text"

export const COMPARISON_GROUP = {
  KITS: "kits",
  STACK: "stack",
} as const

type ComparisonGroup = (typeof COMPARISON_GROUP)[keyof typeof COMPARISON_GROUP]

const COMPARISON_GROUPS = [COMPARISON_GROUP.KITS, COMPARISON_GROUP.STACK] as const

export interface ComparedPost {
  readonly group: ComparisonGroup
  readonly title: string
  readonly url: string
}

export const loadComparedPosts = async (locale: SupportedLocale): Promise<ComparedPost[]> => {
  const posts = await loadBlogIndex(locale)

  return posts
    .filter(({ tags }) => tags.includes(BLOG_TAG.COMPARISON))
    .map(({ metaTitle, tags, title, url }) => ({
      group: tags.includes(BLOG_TAG.BOILERPLATE) ? COMPARISON_GROUP.KITS : COMPARISON_GROUP.STACK,
      title: formatPostText({ locale, text: metaTitle ?? title }),
      url: localizePathname({ locale, pathname: url }),
    }))
}

export const comparedPostsQuery = (locale: SupportedLocale) =>
  queryOptions({
    meta: { public: true },
    queryFn: () => loadComparedPosts(locale),
    queryKey: ["blog", "compared", locale],
    staleTime: Infinity,
  })

export const ComparedPosts = (): JSX.Element | undefined => {
  const t = useTranslations("pages.landing.compare.content")

  const { data: compared } = useSuspenseQuery(comparedPostsQuery(getCurrentLocale()))

  const groups = COMPARISON_GROUPS.map((group) => ({ group, posts: compared.filter((post) => post.group === group) })).filter(
    ({ posts }) => posts.length > 0,
  )

  if (groups.length === 0) {
    return
  }

  return (
    <div className="mt-14 md:mt-16">
      <h3 className="text-title text-foreground">{t("title")}</h3>
      <p className="mt-3 max-w-2xl text-body text-pretty text-muted-foreground">{t("description")}</p>
      <div className="mt-8 grid gap-x-16 gap-y-10 md:grid-cols-2">
        {groups.map(({ group, posts }) => (
          <div key={group}>
            <h4 className="text-label text-muted-foreground uppercase">{t(`groups.${group}`)}</h4>
            <ul className="mt-3 divide-y divide-border border-y border-border">
              {posts.map((post) => (
                <li key={post.url}>
                  <Link
                    className="group flex items-baseline justify-between gap-4 rounded-sm py-3.5 text-body-sm font-medium text-foreground transition-colors duration-200 ease-exp hover:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    to={post.url}
                  >
                    <span className="min-w-0 text-pretty">{post.title}</span>
                    <ArrowRight
                      aria-hidden
                      className="size-3.5 shrink-0 transition-transform duration-200 ease-exp group-hover:translate-x-0.5 motion-reduce:transition-none"
                      strokeWidth={2}
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}
