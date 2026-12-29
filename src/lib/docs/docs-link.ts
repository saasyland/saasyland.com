import { ROUTES } from "~/src/routes"

const DOCS_PAGE_PREFIX = `${ROUTES.DOCS.INDEX}/`

const CHANGELOG_PAGE = new RegExp(String.raw`${ROUTES.DOCS.PROJECT.CHANGELOG.PAGE.BASE}/\d+$`, "u")

export const docsPageLink = (path: string) => ({ params: { _splat: path.slice(DOCS_PAGE_PREFIX.length) }, to: ROUTES.DOCS.PAGE }) as const

export const docsPathname = (pathname: string): string => pathname.replace(CHANGELOG_PAGE, ROUTES.DOCS.PROJECT.CHANGELOG.INDEX)
