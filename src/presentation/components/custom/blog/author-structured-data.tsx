import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { SEO } from "~/src/modules/_core/constants/seo"

import { useBlogAuthor } from "~/src/hooks/blog/use-blog-author"

import { blogAuthorPath } from "~/src/lib/blog/blog-archive"
import { authorNode } from "~/src/lib/blog/blog-seo"
import { breadcrumbList, buildTitle } from "~/src/lib/seo/seo"

import { StructuredData } from "~/src/presentation/components/custom/document/structured-data"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export const AuthorStructuredData = (): JSX.Element => {
  const t = useTranslations("pages.blog")

  const locale = getCurrentLocale()
  const author = useBlogAuthor()
  const person = authorNode({ author, locale })

  return (
    <StructuredData
      data={{
        "@context": SEO.SCHEMA.CONTEXT,
        "@graph": [
          {
            "@id": person.url,
            "@type": "ProfilePage",
            description: author.bio,
            inLanguage: locale,
            mainEntity: { "@id": person["@id"] },
            name: buildTitle({ locale, title: author.name }),
            url: person.url,
          },
          person,
          breadcrumbList({
            baseUrl: APP_URL,
            items: [
              SEO.HOME_BREADCRUMB,
              { name: t("name"), pathname: ROUTES.BLOG.INDEX },
              { name: author.name, pathname: blogAuthorPath(author.id) },
            ],
            locale,
          }),
        ],
      }}
    />
  )
}
