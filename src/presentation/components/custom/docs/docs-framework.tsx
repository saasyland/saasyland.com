import type { ComponentProps, JSX, ReactNode } from "react"

import { FrameworkProvider, Link, useParams, usePathname, useRouter } from "fumadocs-core/framework"
import { TanstackProvider } from "fumadocs-core/framework/tanstack"

import { ROUTES } from "~/src/routes"

const CHANGELOG_PAGE = new RegExp(String.raw`${ROUTES.DOCS.PROJECT.CHANGELOG.PAGE.BASE}/\d+$`, "u")

const RouterLink = (props: ComponentProps<typeof Link>): JSX.Element => (
  <TanstackProvider>
    <Link {...props} />
  </TanstackProvider>
)

export const docsPathname = (pathname: string): string => pathname.replace(CHANGELOG_PAGE, ROUTES.DOCS.PROJECT.CHANGELOG.INDEX)

export const DocsFramework = ({ children }: { readonly children: ReactNode }): JSX.Element => {
  const pathname = docsPathname(usePathname())
  const params = useParams()
  const router = useRouter()

  return (
    <FrameworkProvider Link={RouterLink} useParams={() => params} usePathname={() => pathname} useRouter={() => router}>
      {children}
    </FrameworkProvider>
  )
}
