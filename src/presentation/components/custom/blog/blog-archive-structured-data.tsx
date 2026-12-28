import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { BLOG } from "~/src/modules/_core/constants/blog"
import { SEO } from "~/src/modules/_core/constants/seo"

import { blogArchivePath } from "~/src/lib/blog/blog-archive"
import { postListNode } from "~/src/lib/blog/blog-seo"
import { breadcrumbList, buildTitle, localizedUrl } from "~/src/lib/seo/seo"

import { StructuredData } from "~/src/presentation/components/custom/document/structured-data"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const route = getRouteApi("/_site/_marketing/blog/page/$page")

export const BlogArchiveStructuredData = (): JSX.Element => {
  const t = useTranslations("pages")

  const locale = getCurrentLocale()
  const { listed, page, pages, posts } = route.useLoaderData()

  const pathname = blogArchivePath(page)
  const blogUrl = localizedUrl({ baseUrl: APP_URL, locale, pathname: ROUTES.BLOG.INDEX })
  const url = localizedUrl({ baseUrl: APP_URL, locale, pathname })

  return (
    <StructuredData
      data={{
        "@context": SEO.SCHEMA.CONTEXT,
        "@graph": [
          {
            "@id": url,
            "@type": "CollectionPage",
            description: t("blog-archive.metadata.description", { page, pages, total: posts.length }),
            inLanguage: locale,
            isPartOf: { "@id": `${blogUrl}#blog`, "@type": "Blog", url: blogUrl },
            mainEntity: { "@id": `${url}#posts` },
            name: buildTitle({ locale, title: t("blog-archive.metadata.title", { page }) }),
            url,
          },
          postListNode({
            id: `${url}#posts`,
            offset: (page - BLOG.ARCHIVE.FIRST_PAGE) * BLOG.ARCHIVE.PAGE_SIZE,
            posts: listed,
            total: posts.length,
          }),
          breadcrumbList({
            baseUrl: APP_URL,
            items: [
              SEO.HOME_BREADCRUMB,
              { name: t("blog.name"), pathname: ROUTES.BLOG.INDEX },
              { name: t("blog-archive.metadata.title", { page }), pathname },
            ],
            locale,
          }),
        ],
      }}
    />
  )
}
