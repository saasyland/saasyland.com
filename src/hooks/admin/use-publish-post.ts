import { useMutation, useQueryClient } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { GITHUB } from "~/src/integrations/github/github.constants"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"
import { useLocaleList } from "~/src/hooks/intl/use-locale-list"

import { publishPostMutation } from "~/src/lib/blog/post-editor"
import { refreshPost } from "~/src/lib/blog/post-publish"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.ADMIN.BLOG.POST)

export const usePublishPost = () => {
  const t = useTranslations("pages.admin.blog.editor")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const localeList = useLocaleList()

  const { slug } = route.useParams()

  const { isPending, mutate } = useMutation({
    ...publishPostMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async (result) => {
      if (result.outcome === GITHUB.POST_PUBLISH.PUBLISHED) {
        toast.success(t("published", { number: result.pullRequest.number }))
        await refreshPost({ queryClient, slug })

        return
      }

      if (result.outcome === GITHUB.POST_PUBLISH.INCOMPLETE) {
        toast.error(t("incomplete", { languages: localeList(result.locales) }))

        return
      }

      toast.error(result.outcome === GITHUB.POST_PUBLISH.CONFLICT ? t("conflict") : t("unconfigured.title"))
    },
  })

  const publish = (head: string): void => {
    mutate({ head, slug })
  }

  return { isPending, publish }
}
