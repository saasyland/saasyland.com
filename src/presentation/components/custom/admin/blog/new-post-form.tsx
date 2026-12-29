import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { useRouter } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import { blogZodSchemas } from "~/src/modules/_core/zod/blog"

import { PostFieldError } from "~/src/presentation/components/custom/admin/blog/post-field-error"
import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"
import { DialogForm } from "~/src/presentation/components/custom/feedback/dialog-form"

import { ROUTES } from "~/src/routes"

export const NewPostForm = (): JSX.Element => {
  const t = useTranslations("pages.admin.blog.newPost")
  const router = useRouter()

  const form = useForm({
    defaultValues: { slug: "" },
    listeners: { onBlur: validateOnBlur },

    onSubmit: async ({ value }) => {
      await router.navigate({ params: { slug: value.slug }, to: ROUTES.ADMIN.BLOG.POST })
    },

    validators: { onChange: blogZodSchemas.postSlug },
  })

  return (
    <DialogForm cancel={t("cancel")} confirm={t("create")} description={t("description")} form={form} title={t("title")}>
      <form.Field name="slug">
        {(field) => (
          <LocalizedTextField className="font-mono" field={field} id="new-post-slug" label={t("slug")}>
            <PostFieldError field={field} id="new-post-slug-error" />
          </LocalizedTextField>
        )}
      </form.Field>
    </DialogForm>
  )
}
