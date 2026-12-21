import { type JSX, Suspense } from "react"

import { RootProvider } from "@fumadocs/base-ui/provider/tanstack"

import { useFumadocsI18n } from "~/src/hooks/use-fumadocs-i18n"

import { BlogContent } from "~/src/presentation/components/custom/blog/blog-content"
import { PostBodyPending } from "~/src/presentation/components/custom/blog/post-body-pending"

const SEARCH = { enabled: false }

const THEME = { enabled: false }

export const PostBody = (): JSX.Element => {
  const i18n = useFumadocsI18n()

  return (
    <RootProvider i18n={i18n} search={SEARCH} theme={THEME}>
      <Suspense fallback={<PostBodyPending />}>
        <div className="typeset typeset-article">
          <BlogContent />
        </div>
      </Suspense>
    </RootProvider>
  )
}
