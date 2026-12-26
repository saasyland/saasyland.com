import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { POST_SAVE } from "~/src/integrations/github/github.constants"
import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { useErrorMessage } from "~/src/hooks/use-error-message"
import { useFormLocale } from "~/src/hooks/use-form-locale"
import { useLocaleList } from "~/src/hooks/use-locale-list"

import { savePostDraftMutation } from "~/src/lib/blog/post-editor"
import { changedSources, postFormSchema, postFormValues } from "~/src/lib/blog/post-form"
import { type EditablePost, refreshPost } from "~/src/lib/blog/post-publish"

const route = getRouteApi("/admin/blog/$slug")

export const usePostEditorForm = ({ post, today }: { readonly post: EditablePost; readonly today: string }) => {
  const t = useTranslations("pages.admin.blog.editor")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const localeList = useLocaleList()

  const { slug } = route.useParams()

  const save = useMutation({
    ...savePostDraftMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async (result) => {
      if (result.outcome === POST_SAVE.SAVED) {
        toast.success(t("saved"))
        await refreshPost({ queryClient, slug })

        return
      }

      if (result.outcome === POST_SAVE.INVALID) {
        toast.error(t("invalid", { languages: localeList(result.locales) }))

        return
      }

      toast.error(result.outcome === POST_SAVE.CONFLICT ? t("conflict") : t("unconfigured.title"))
    },
  })

  const form = useForm({
    defaultValues: postFormValues({ files: post.files, today }),
    listeners: { onBlur: validateOnBlur },

    onSubmit: async ({ formApi, value }) => {
      const edited = new Set(I18N.SUPPORTED_LOCALES.filter((locale) => formApi.getFieldMeta(`body.${locale}`)?.isDirty ?? false))

      const files = await changedSources({ edited, files: post.files, today, values: value })
      if (Object.keys(files).length === 0) {
        toast.info(t("unchanged"))

        return
      }

      save.mutate({ files, head: post.head, slug })
    },

    validators: { onChange: postFormSchema },
  })

  const languages = useFormLocale({
    form,

    localized: ({ description, excerpt, metaDescription, metaTitle, title }) => ({
      texts: { description, excerpt, metaDescription, metaTitle, title },
    }),
  })

  return { form, isSaving: save.isPending, languages }
}

export type PostEditorForm = ReturnType<typeof usePostEditorForm>
