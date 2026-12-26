import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { BlogPostRow } from "~/src/lib/blog/blog-posts"

export const BlogPostLanguages = ({ locales }: Pick<BlogPostRow, "locales">): JSX.Element => {
  const t = useTranslations("locales")

  return (
    <ul className="flex flex-wrap gap-1">
      {locales.map((locale) => (
        <li className="rounded-sm border border-border px-1 font-mono text-spec text-muted-foreground" key={locale}>
          <span aria-hidden>{new Intl.Locale(locale).language}</span>
          <span className="sr-only">{t(locale)}</span>
        </li>
      ))}
    </ul>
  )
}
