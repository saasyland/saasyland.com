import { useMutation } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { toast } from "sonner"
import { v7 } from "uuid"

import { NEWSLETTER_ISSUE_STATUS } from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import type { NewsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.types"
import { createNewsletterIssueMutation } from "~/src/modules/newsletter-issue/use-cases/create-newsletter-issue"

import { useErrorMessage } from "~/src/hooks/use-error-message"
import { useNewsletterSending } from "~/src/hooks/use-newsletter-sending"

import { ROUTES } from "~/src/routes"

export const useNewIssueSending = () => {
  const router = useRouter()
  const errorMessage = useErrorMessage()

  const create = useMutation({
    ...createNewsletterIssueMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },
  })
  const sending = useNewsletterSending()

  return {
    isPending: create.isPending || sending.isPending,

    send: (texts: NewsletterIssue["issueTexts"]) => {
      const issueId = create.variables?.issueId ?? v7()
      create.mutate(
        { ...texts, issueId },
        {
          onSuccess: () => {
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
        },
      )
    },
  }
}
