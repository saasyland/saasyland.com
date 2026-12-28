import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { BLOG } from "~/src/modules/_core/constants/blog"
import type { Blog } from "~/src/modules/_core/types/blog"

import { useBlogAuthor } from "~/src/hooks/blog/use-blog-author"

import { Github } from "~/src/presentation/components/custom/icons/github"
import { LinkedIn } from "~/src/presentation/components/custom/icons/linked-in"

const PROFILE_ICONS: Record<Blog["authorProfile"], (props: ComponentProps<"svg">) => JSX.Element> = {
  [BLOG.AUTHOR_PROFILE.GITHUB]: Github,
  [BLOG.AUTHOR_PROFILE.LINKEDIN]: LinkedIn,
}

export const AuthorLinks = (): JSX.Element => {
  const t = useTranslations("pages.blog.author.profiles")

  const { name, profiles } = useBlogAuthor()

  return (
    <ul className="flex items-center">
      {profiles.map(({ network, url }) => {
        const Icon = PROFILE_ICONS[network]

        return (
          <li key={network}>
            <a
              aria-label={t(network, { name })}
              className="inline-flex items-center justify-center rounded-md p-1.5 text-muted-foreground transition-colors duration-200 ease-exp hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              href={url}
              rel="me noopener noreferrer"
              target="_blank"
            >
              <Icon className="size-4" />
            </a>
          </li>
        )
      })}
    </ul>
  )
}
