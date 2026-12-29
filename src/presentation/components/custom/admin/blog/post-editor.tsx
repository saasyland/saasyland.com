import type { JSX } from "react"

import { getRouteApi, linkOptions } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { submitForm } from "~/src/integrations/tanstack-form/form.submit"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import type { Blog } from "~/src/modules/_core/types/blog"

import { usePostEditorForm } from "~/src/hooks/admin/use-post-editor-form"

import { postUrl } from "~/src/lib/blog/blog-link"

import { Button } from "~/src/presentation/components/shadcn/button"

import { PostContent } from "~/src/presentation/components/custom/admin/blog/post-content"
import { PostDetails } from "~/src/presentation/components/custom/admin/blog/post-details"
import { PostPublishButton } from "~/src/presentation/components/custom/admin/blog/post-publish-button"
import { PostPublishStatus } from "~/src/presentation/components/custom/admin/blog/post-publish-status"
import { UnsavedChangesDialog } from "~/src/presentation/components/custom/admin/unsaved-changes-dialog"
import { PageHeader } from "~/src/presentation/components/custom/page/page-header"

import { ADMIN_PAGE_CLASS } from "~/src/presentation/styles/classes/page"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.ADMIN.BLOG.POST)

interface PostEditorProps {
  readonly post: Blog["editablePost"]
  readonly today: string
}

export const PostEditor = ({ post, today }: PostEditorProps): JSX.Element => {
  const t = useTranslations("pages.admin.blog.editor")

  const { slug } = route.useParams()

  const { form, isSaving, languages } = usePostEditorForm({ post, today })

  const { head = "", published } = post
  const title = languages.texts.title[I18N.DEFAULT_LOCALE] ?? ""

  return (
    <form
      className={ADMIN_PAGE_CLASS}
      method="post"
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form, revealInvalid: languages.showFirstInvalid })
      }}
    >
      <UnsavedChangesDialog form={form} />
      <PageHeader
        actions={
          <>
            <Button className="h-9" isPending={isSaving} size="sm" type="submit" variant="outline">
              {t("save")}
            </Button>
            <PostPublishButton form={form} head={head} />
          </>
        }
        back={{ label: t("back"), link: linkOptions({ to: ROUTES.ADMIN.BLOG.INDEX }) }}
        description={postUrl(slug)}
        title={title.trim().length === 0 ? t("newTitle") : title}
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <PostContent form={form} languages={languages} published={published} />
        <div className="flex flex-col gap-6">
          <PostPublishStatus hasDraft={Boolean(head)} />
          <PostDetails form={form} languages={languages} />
        </div>
      </div>
    </form>
  )
}
