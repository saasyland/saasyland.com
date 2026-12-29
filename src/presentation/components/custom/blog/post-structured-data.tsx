import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { BLOG } from "~/src/modules/_core/constants/blog"
import { SEO } from "~/src/modules/_core/constants/seo"

import { useBlogAuthor } from "~/src/hooks/blog/use-blog-author"

import { authorNode } from "~/src/lib/blog/blog-seo"
import { absoluteUrl, breadcrumbList, postDates } from "~/src/lib/seo/seo"

import { StructuredData } from "~/src/presentation/components/custom/document/structured-data"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES, ROUTE_IDS } from "~/src/routes"

const route = getRouteApi(ROUTE_IDS.BLOG.POST)

export const PostStructuredData = (): JSX.Element => {
  const t = useTranslations("pages.blog")
  const locale = getCurrentLocale()

  const { metadata, post } = route.useLoaderData()
  const { image, tags, title } = post
  const { modified, published } = postDates(metadata.dates)
  const person = authorNode({ author: useBlogAuthor(), locale })
  const url = absoluteUrl({ baseUrl: APP_URL, path: post.url })

  return (
    <StructuredData
      data={{
        "@context": SEO.SCHEMA.CONTEXT,
        "@graph": [
          {
            "@type": "BlogPosting",
            author: { "@id": person["@id"], "@type": "Person", name: person.name, url: person.url },
            dateModified: modified,
            datePublished: published,
            description: post.description ?? post.summary,
            headline: title,
            ...(image && {
              image: {
                "@type": "ImageObject",
                height: BLOG.COVER.HEIGHT,
                url: absoluteUrl({ baseUrl: APP_URL, path: image }),
                width: BLOG.COVER.WIDTH,
              },
            }),
            inLanguage: locale,
            ...(tags.some(Boolean) && { keywords: tags.map((tag) => t(`tags.${tag}`)) }),
            mainEntityOfPage: { "@id": url, "@type": "WebPage" },
            publisher: SEO.ORGANIZATION,
            url,
          },
          person,
          breadcrumbList({
            baseUrl: APP_URL,
            items: [SEO.HOME_BREADCRUMB, { name: t("name"), pathname: ROUTES.BLOG.INDEX }, { name: title, pathname: post.url }],
            locale,
          }),
        ],
      }}
    />
  )
}
