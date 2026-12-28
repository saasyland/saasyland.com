import type { JSX } from "react"

import { useMutation } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { MailCheck } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { resendPurchaseConfirmationMutation } from "~/src/modules/license/use-cases/resend-purchase-confirmation"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.ADMIN.USERS.USER)

export const UserLicenseResendButton = (): JSX.Element => {
  const t = useTranslations("pages.admin.users.license.actions")
  const errorMessage = useErrorMessage()

  const { userId } = route.useParams()
  const resend = useMutation({
    ...resendPurchaseConfirmationMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: ({ email }) => {
      toast.success(t("resent", { email }))
    },
  })

  return (
    <Button
      className="h-auto min-h-8 gap-2 text-balance whitespace-normal"
      isPending={resend.isPending}
      onPress={() => {
        resend.mutate({ userId })
      }}
      size="sm"
      variant="outline"
    >
      <MailCheck aria-hidden className="size-4" />
      {t("resend")}
    </Button>
  )
}
