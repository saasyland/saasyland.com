import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { TIME } from "~/src/modules/_core/constants/time"
import { NEWSLETTER_ISSUE } from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import type { NewsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.types"
import { createNewsletterIssueMutation } from "~/src/modules/newsletter-issue/use-cases/create-newsletter-issue"

import { useNewsletterSending } from "~/src/hooks/admin/use-newsletter-sending"
import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { ROUTES } from "~/src/routes"

export const useNewIssueSending = () => {
  const t = useTranslations("pages.admin.newsletter.compose")
  const router = useRouter()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const sending = useNewsletterSending()

  const openSentIssue = ({ status }: NewsletterIssue["progress"]): void => {
    if (status === NEWSLETTER_ISSUE.STATUS.SENT) {
      void router.navigate({ ignoreBlocker: true, to: ROUTES.ADMIN.NEWSLETTER.ISSUES })
    }
  }
  const create = useMutation({
    ...createNewsletterIssueMutation,

    onError: (error) => {
      if (error.message === ERROR_CODES.CONFLICT.code) {
        toast.error(t("feedback.conflict"), { duration: NEWSLETTER_ISSUE.CONFLICT_TOAST_SECONDS * TIME.MILLISECONDS_PER_SECOND })
      } else {
        toast.error(errorMessage(error))
      }

      return queryClient.invalidateQueries({ queryKey: NEWSLETTER_ISSUE.QUERY_KEYS.ALL })
    },

    onSuccess: ({ issueId }) => {
      const isLastSave = queryClient.isMutating({ mutationKey: createNewsletterIssueMutation.mutationKey }) === 1

      if (isLastSave) {
        sending.mutate({ issueId }, { onSuccess: openSentIssue })
      }
    },

    scope: { id: NEWSLETTER_ISSUE.CREATE_SCOPE_ID },
  })

  return { isPending: create.isPending || sending.isPending, send: create.mutate }
}
