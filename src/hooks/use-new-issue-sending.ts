import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"
import {
  NEWSLETTER_ISSUE_CONFLICT_TOAST_SECONDS,
  NEWSLETTER_ISSUE_QUERY_KEYS,
  NEWSLETTER_ISSUE_STATUS,
} from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import type { NewsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.types"
import { createNewsletterIssueMutation } from "~/src/modules/newsletter-issue/use-cases/create-newsletter-issue"

import { useErrorMessage } from "~/src/hooks/use-error-message"
import { useNewsletterSending } from "~/src/hooks/use-newsletter-sending"

import { ROUTES } from "~/src/routes"

export const useNewIssueSending = () => {
  const t = useTranslations("pages.admin.newsletter.compose")
  const router = useRouter()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const create = useMutation({
    ...createNewsletterIssueMutation,

    onError: (error) => {
      if (error.message === ERROR_CODES.CONFLICT) {
        toast.error(t("feedback.conflict"), { duration: NEWSLETTER_ISSUE_CONFLICT_TOAST_SECONDS * MILLISECONDS_PER_SECOND })
      } else {
        toast.error(errorMessage(error))
      }

      return queryClient.invalidateQueries({ queryKey: NEWSLETTER_ISSUE_QUERY_KEYS.ALL })
    },
  })
  const sending = useNewsletterSending()

  return {
    isPending: create.isPending || sending.isPending,

    send: (issue: NewsletterIssue["createNewsletterIssue"]) => {
      create.mutate(issue, {
        onSuccess: ({ issueId }) => {
          sending.mutate(
            { issueId },
            {
              onSuccess: ({ status }) => {
                if (status === NEWSLETTER_ISSUE_STATUS.SENT) {
                  void router.navigate({ ignoreBlocker: true, to: ROUTES.ADMIN.NEWSLETTER.ISSUES })
                }
              },
            },
          )
        },
      })
    },
  }
}
