import { screen, within } from "@testing-library/react"
import { loadBlogIndex } from "virtual:content-indexes"
import { vi } from "vite-plus/test"

import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { HTTP } from "~/src/modules/_core/constants/http"

import { present } from "~/src/lib/testing/lib/present"
import { renderPage } from "~/src/lib/testing/render/page"

import { ROUTES } from "~/src/routes"

export const renderBlog = ({
  locale = I18N.DEFAULT_LOCALE,
  path = ROUTES.BLOG.INDEX,
  posts,
}: {
  readonly locale?: I18n["locale"]
  readonly path?: string
  readonly posts: Fumadocs["blogIndex"]
}) => {
  vi.mocked(loadBlogIndex).mockResolvedValue(posts)

  return renderPage({ locale, path })
}

export const sectionTitled = (title: string) => within(present(screen.getByRole("heading", { level: 2, name: title }).closest("section")))

export const rowsOf = (title: string): string[] =>
  sectionTitled(title)
    .queryAllByRole("heading", { level: 3 })
    .map((heading) => heading.textContent)

export const structuredData = (): unknown =>
  JSON.parse(present(document.querySelector(`script[type="${HTTP.CONTENT_TYPE.LD_JSON}"]`)?.textContent))
