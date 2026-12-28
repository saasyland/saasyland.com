import type { JSX, ReactNode } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { BLOG } from "~/src/modules/_core/constants/blog"

import { blogPostLink } from "~/src/lib/blog/blog-link"

import { FaqItem } from "~/src/presentation/components/custom/faq/faq-item"

import { ROUTES } from "~/src/routes"

const FAQ_ID = "compare"

const POST_LINKS = Object.fromEntries(
  Object.entries(BLOG.COMPARISON_FAQ_POSTS).map(([tag, slug]) => [
    tag,
    (chunks: ReactNode) => (
      <Link
        className="rounded-sm text-foreground underline decoration-border underline-offset-4 transition-colors duration-200 ease-exp hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        {...blogPostLink(`${ROUTES.BLOG.INDEX}/${slug}`)}
      >
        {chunks}
      </Link>
    ),
  ]),
)

export const ComparisonsFaqItem = (): JSX.Element => {
  const t = useTranslations("pages.landing.faq.content.items.compare")

  return <FaqItem answer={t.rich("answer", POST_LINKS)} id={FAQ_ID} question={t("question")} />
}
