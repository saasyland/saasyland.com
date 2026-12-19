import { ROUTES } from "~/src/routes"

const BLOG_POST_PREFIX = `${ROUTES.BLOG.INDEX}/`

export const blogPostLink = (url: string) => ({ params: { _splat: url.slice(BLOG_POST_PREFIX.length) }, to: "/blog/$" }) as const
