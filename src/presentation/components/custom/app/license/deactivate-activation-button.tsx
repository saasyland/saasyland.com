import type { JSX } from "react"

import type { models } from "@polar-sh/sdk/2026-10"
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { Unplug } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { hasIssuedKey } from "~/src/modules/license/license.utils"
import { deactivateLicenseMutation } from "~/src/modules/license/use-cases/deactivate-license"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { AlertDialogTrigger } from "~/src/presentation/components/shadcn/alert-dialog"
import { Button } from "~/src/presentation/components/shadcn/button"
import { Spinner } from "~/src/presentation/components/shadcn/spinner"
import { Tooltip, TooltipTrigger } from "~/src/presentation/components/shadcn/tooltip"

import { ConfirmDialog } from "~/src/presentation/components/custom/feedback/confirm-dialog"

export const DeactivateActivationButton = ({
  activation,
}: {
  readonly activation: models.LicenseKeyActivationBase
}): JSX.Element | undefined => {
  const t = useTranslations("pages.license.activations")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const { license } = useSuspenseQuery(currentLicenseQuery).data

  const { isPending, mutate } = useMutation({
    ...deactivateLicenseMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async () => {
      await queryClient.cancelQueries({ queryKey: LICENSE.QUERY_KEYS.ACTIVATIONS })
      queryClient.setQueriesData<License["currentMachines"]>(
        { queryKey: LICENSE.QUERY_KEYS.ACTIVATIONS },
        (current) => current?.activations && { ...current, activations: current.activations.filter(({ id }) => id !== activation.id) },
      )
      toast.success(t("success"))
    },
  })

  if (hasIssuedKey(license)) {
    return (
      <div className="flex justify-end">
        <AlertDialogTrigger>
          <TooltipTrigger>
            <Button
              aria-label={t("deactivateLabel", { machine: activation.label })}
              className="size-8 text-muted-foreground"
              isDisabled={isPending}
              size="icon"
              variant="ghost"
            >
              {isPending ? <Spinner /> : <Unplug aria-hidden className="size-4" />}
            </Button>
            <Tooltip>{isPending ? t("deactivating") : t("deactivate")}</Tooltip>
          </TooltipTrigger>
          <ConfirmDialog
            cancel={t("confirm.cancel")}
            confirm={t("confirm.action")}
            description={t("confirm.description", { machine: activation.label })}
            onPress={() => {
              mutate({ activationId: activation.id })
            }}
            title={t("confirm.title")}
          />
        </AlertDialogTrigger>
      </div>
    )
  }
}
