import type { JSX } from "react"

import { useMutation } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { authClient } from "~/src/integrations/better-auth/auth.browser"

import { HTTP } from "~/src/modules/_core/constants/http"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Spinner } from "~/src/presentation/components/shadcn/spinner"

import { ROUTES } from "~/src/routes"

export const CustomerPortalButton = (): JSX.Element => {
  const t = useTranslations("pages.billing")
  const errorMessage = useErrorMessage()

  const { isPending, mutate } = useMutation({
    mutationFn: () => authClient.$fetch(ROUTES.API.AUTH.POLAR.CUSTOMER_PORTAL, { method: HTTP.METHOD.GET }),

    onError: (error) => {
      toast.error(errorMessage(error))
    },
  })

  return (
    <Button
      isDisabled={isPending}
      onPress={() => {
        mutate()
      }}
      size="sm"
      variant="outline"
    >
      {isPending && <Spinner />}
      {t("manage")}
    </Button>
  )
}
