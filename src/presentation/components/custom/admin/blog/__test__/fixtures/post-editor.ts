import { vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { BLOG } from "~/src/modules/_core/constants/blog"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import type { Blog } from "~/src/modules/_core/types/blog"

import { postEditorQuery, publishStatusQuery } from "~/src/lib/blog/post-editor"
import { renderPage } from "~/src/lib/testing/render/page"

import { ROUTES } from "~/src/routes"

export const POST_SLUG = "notes"

export const POST_HEAD = "a".repeat(40)

export const TODAY = "2026-12-05"

export const postSource = ({
  body,
  extra = "",
  title = "Release notes",
}: {
  readonly body: string
  readonly extra?: string
  readonly title?: string
}): string =>
  `---\ntitle: "${title}"\nauthor: ${BLOG.AUTHOR.PIOTR_BOROWIECKI}\ndate: 2026-11-01\ntags:\n  - ${BLOG.TAG.RELEASE}\n${extra}---\n\n${body}`

export const EXISTING_POST: Blog["editablePost"] = {
  files: {
    [I18N.SUPPORTED_LOCALE.DE_DE]: "---\n- not a mapping\n---\n\nText.\n",
    [I18N.SUPPORTED_LOCALE.EN_US]: postSource({ body: "- first\n- second\n\nClosing words.\n", extra: 'excerpt: "Short"\n' }),
  },
  head: POST_HEAD,
  outcome: READ_OUTCOME.READY,
  published: { [I18N.SUPPORTED_LOCALE.EN_US]: postSource({ body: "Old body.\n" }) },
  pullRequest: undefined,
}

export const renderPostEditor = async ({
  post = EXISTING_POST,
  status = Promise.resolve({}),
}: {
  readonly post?: Blog["editablePost"]
  readonly status?: Promise<Blog["publishStatus"]>
} = {}) => {
  const page = await renderPage({
    account: { role: AUTH.ROLE.ADMIN },
    path: `${ROUTES.ADMIN.BLOG.INDEX}/${POST_SLUG}`,

    seed: (queryClient) => {
      queryClient.setQueryData(postEditorQuery({ slug: POST_SLUG }).queryKey, post, { updatedAt: Date.parse(TODAY) })
      void queryClient.query({ ...publishStatusQuery({ slug: POST_SLUG }), queryFn: () => status })
    },
  })
  const invalidateQueries = vi.spyOn(page.queryClient, "invalidateQueries").mockResolvedValue()

  return { ...page, invalidateQueries }
}
