import type { JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { UserRoundX } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { expireSession } from "~/src/integrations/better-auth/auth.session"

import { stopImpersonatingUserMutation } from "~/src/modules/user/use-cases/stop-impersonating-user"
import type { User } from "~/src/modules/user/user.types"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"

import { ROUTES } from "~/src/routes"

export const StopImpersonatingButton = ({ user }: { readonly user: Pick<User["select"], "id" | "name"> }): JSX.Element => {
  const t = useTranslations("components.custom.impersonation-banner")
  const router = useRouter()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const stopImpersonating = useMutation({
    ...stopImpersonatingUserMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async (_admin, { id, name }) => {
      await expireSession(queryClient)
      await router.navigate({ params: { userId: id }, replace: true, to: ROUTES.ADMIN.USERS.USER })
      toast.success(t("stopped", { name }))
    },
  })

  return (
    <Button
      className="h-8 gap-2"
      isPending={stopImpersonating.isPending}
      onPress={() => {
        stopImpersonating.mutate(user)
      }}
      size="sm"
      variant="outline"
    >
      <UserRoundX aria-hidden className="size-4" />
      {t("stop")}
    </Button>
  )
}
