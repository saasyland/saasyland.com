import type { JSX } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { useBlogAuthor } from "~/src/hooks/blog/use-blog-author"

import { AuthorLinks } from "~/src/presentation/components/custom/blog/author-links"
import { AuthorPhoto } from "~/src/presentation/components/custom/blog/author-photo"

import { ROUTES } from "~/src/routes"

export const PostAuthor = (): JSX.Element => {
  const t = useTranslations("pages.blog")

  const { bio, id, name, role } = useBlogAuthor()

  return (
    <div className="mt-10 flex flex-col gap-5 rounded-lg border border-border bg-card p-6 sm:flex-row sm:gap-6 md:p-8">
      <AuthorPhoto aria-hidden className="size-16" sizes="4rem" />
      <div className="min-w-0 flex-1">
        <p className="text-label text-muted-foreground uppercase">{t("author.writtenBy")}</p>
        <p className="mt-1.5 text-title-lg text-foreground">
          <Link
            className="rounded-sm underline decoration-border underline-offset-4 transition-colors duration-200 ease-exp hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            params={{ author: id }}
            rel="author"
            to={ROUTES.AUTHORS.AUTHOR}
          >
            {name}
          </Link>
        </p>
        <p className="mt-1 text-body-sm text-muted-foreground">{role}</p>
        <p className="mt-4 max-w-[64ch] text-body text-pretty text-muted-foreground">{bio}</p>
        <div className="mt-4 -ml-1.5">
          <AuthorLinks />
        </div>
      </div>
    </div>
  )
}
