import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { blogPostLink, postUrl } from "~/src/lib/blog/blog-link"

import { ROUTES } from "~/src/routes"

const SLUG = "vercel-vs-cloudflare"

describe("the links to a post", () => {
  it.each(I18N.SUPPORTED_LOCALES)("links a post through the blog route's splat from its %s address", (locale) => {
    expect(blogPostLink(localizePathname({ locale, pathname: `${ROUTES.BLOG.INDEX}/${SLUG}` }))).toStrictEqual({
      params: { _splat: SLUG },
      to: ROUTES.BLOG.POST,
    })
  })

  it("gives a post's public address", () => {
    expect(postUrl(SLUG)).toBe(`${ROUTES.BLOG.INDEX}/${SLUG}`)
  })
})
