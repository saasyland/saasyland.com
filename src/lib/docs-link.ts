import { ROUTES } from "~/src/routes"

const DOCS_PAGE_PREFIX = `${ROUTES.DOCS.INDEX}/`

export const docsPageLink = (path: string) => ({ params: { _splat: path.slice(DOCS_PAGE_PREFIX.length) }, to: "/docs/$" }) as const
