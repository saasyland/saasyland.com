import type { JSX } from "react"

import { getRouteApi, linkOptions } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { submitForm } from "~/src/integrations/tanstack-form/form.submit"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { usePostEditorForm } from "~/src/hooks/use-post-editor-form"

import { ADMIN_PAGE_CLASS } from "~/src/presentation/theme/layout"

import { postUrl } from "~/src/lib/blog-link"
import { isFilled } from "~/src/lib/localized-form"
import type { EditablePost } from "~/src/lib/post-editor"

import { Button } from "~/src/presentation/components/shadcn/button"

import { PostContent } from "~/src/presentation/components/custom/admin/blog/post-content"
import { PostDetails } from "~/src/presentation/components/custom/admin/blog/post-details"
import { PostPublishButton } from "~/src/presentation/components/custom/admin/blog/post-publish-button"
import { PostPublishStatus } from "~/src/presentation/components/custom/admin/blog/post-publish-status"
import { UnsavedChangesDialog } from "~/src/presentation/components/custom/admin/unsaved-changes-dialog"
import { PageHeader } from "~/src/presentation/components/custom/page-header"

import { ROUTES } from "~/src/routes"

const route = getRouteApi("/admin/blog/$slug")

interface PostEditorProps {
  readonly post: EditablePost
  readonly today: string
}

export const PostEditor = ({ post, today }: PostEditorProps): JSX.Element => {
  const t = useTranslations("pages.admin.blog.editor")

  const { slug } = route.useParams()

  const { form, isSaving, languages } = usePostEditorForm({ post, today })

  const { head = "", published } = post
  const { title } = languages.texts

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
        back={{ label: t("back"), link: linkOptions({ to: ROUTES.ADMIN.BLOG }) }}
        description={postUrl(slug)}
        title={isFilled({ locale: I18N.DEFAULT_LOCALE, value: title }) ? title[I18N.DEFAULT_LOCALE] : t("newTitle")}
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <PostContent form={form} languages={languages} published={published} />
        <div className="flex flex-col gap-6">
          <PostPublishStatus hasDraft={head !== ""} />
          <PostDetails form={form} languages={languages} />
        </div>
      </div>
    </form>
  )
}
