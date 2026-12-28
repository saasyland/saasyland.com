import { deLocalizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { ROUTES } from "~/src/routes"

const BLOG_POST_PREFIX = `${ROUTES.BLOG.INDEX}/`

export const postUrl = (slug: string): string => `${BLOG_POST_PREFIX}${slug}`

export const blogPostLink = (url: string) =>
  ({ params: { _splat: deLocalizePathname(url).slice(BLOG_POST_PREFIX.length) }, to: ROUTES.BLOG.POST }) as const
