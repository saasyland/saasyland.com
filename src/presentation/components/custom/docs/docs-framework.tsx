import type { JSX, PropsWithChildren } from "react"

import { FrameworkProvider, useParams, usePathname, useRouter } from "fumadocs-core/framework"

import { docsPathname } from "~/src/lib/docs/docs-link"

import { DocsFrameworkLink } from "~/src/presentation/components/custom/docs/docs-framework-link"

export const DocsFramework = ({ children }: PropsWithChildren): JSX.Element => {
  const pathname = docsPathname(usePathname())
  const params = useParams()
  const router = useRouter()

  return (
    <FrameworkProvider Link={DocsFrameworkLink} useParams={() => params} usePathname={() => pathname} useRouter={() => router}>
      {children}
    </FrameworkProvider>
  )
}
