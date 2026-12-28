import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { BLOG } from "~/src/modules/_core/constants/blog"
import { SEO } from "~/src/modules/_core/constants/seo"

import { blogArchivePage } from "~/src/lib/blog/blog-archive"
import { postListNode } from "~/src/lib/blog/blog-seo"
import { absoluteUrl, breadcrumbList, buildTitle, localizedUrl, toIsoDate } from "~/src/lib/seo/seo"

import { StructuredData } from "~/src/presentation/components/custom/document/structured-data"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES, ROUTE_IDS } from "~/src/routes"

const route = getRouteApi(ROUTE_IDS.BLOG.INDEX)

export const BlogStructuredData = (): JSX.Element => {
  const t = useTranslations("pages.blog")
  const locale = getCurrentLocale()

  const { posts } = route.useLoaderData()
  const url = localizedUrl({ baseUrl: APP_URL, locale, pathname: ROUTES.BLOG.INDEX })

  return (
    <StructuredData
      data={{
        "@context": SEO.SCHEMA.CONTEXT,
        "@graph": [
          {
            "@id": `${url}#blog`,
            "@type": "Blog",
            blogPost: posts.map((post) => ({
              "@type": "BlogPosting",
              datePublished: toIsoDate(post.date),
              headline: post.title,
              url: absoluteUrl({ baseUrl: APP_URL, path: post.url }),
            })),
            description: t("metadata.description"),
            inLanguage: locale,
            mainEntityOfPage: { "@id": `${url}#posts` },
            name: buildTitle({ locale, title: t("name") }),
            publisher: SEO.ORGANIZATION,
            url,
          },
          postListNode({
            id: `${url}#posts`,
            offset: 0,
            posts: blogArchivePage({ page: BLOG.ARCHIVE.FIRST_PAGE, posts }),
            total: posts.length,
          }),
          breadcrumbList({ baseUrl: APP_URL, items: [SEO.HOME_BREADCRUMB, { name: t("name"), pathname: ROUTES.BLOG.INDEX }], locale }),
        ],
      }}
    />
  )
}
