import type { JSX } from "react"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import type { LicenseTier } from "~/src/modules/license/license.constants"
import { deactivateLicenseMutation } from "~/src/modules/license/use-cases/deactivate-license"
import { licenseActivationsQuery } from "~/src/modules/license/use-cases/get-current-license-activations"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "~/src/presentation/components/shadcn/alert-dialog"
import { Button } from "~/src/presentation/components/shadcn/button"
import { Spinner } from "~/src/presentation/components/shadcn/spinner"

interface DeactivateActivationButtonProps {
  readonly activationId: string
  readonly machine: string
  readonly polarLicenseKeyId: string
  readonly tier: LicenseTier
}

export const DeactivateActivationButton = ({ activationId, machine, ...issued }: DeactivateActivationButtonProps): JSX.Element => {
  const t = useTranslations("pages.license.activations")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const activationsQuery = licenseActivationsQuery(issued)

  const { data } = useSuspenseQuery(activationsQuery)
  const { isPending, mutate } = useMutation({
    ...deactivateLicenseMutation,
    onError: (error) => toast.error(errorMessage(error)),
    onSuccess: () => {
      queryClient.setQueryData(activationsQuery.queryKey, {
        ...data,
        activations: data.activations.filter(({ id }) => id !== activationId),
      })
      toast.success(t("success"))
    },
  })

  return (
    <AlertDialogTrigger>
      <Button aria-label={t("deactivateLabel", { machine })} isDisabled={isPending} size="sm" variant="outline">
        {isPending && <Spinner />}
        {isPending ? t("deactivating") : t("deactivate")}
      </Button>
      <AlertDialog>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("confirm.title")}</AlertDialogTitle>
          <AlertDialogDescription>{t("confirm.description", { machine })}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("confirm.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            onPress={() => {
              mutate({ activationId })
            }}
            variant="destructive"
          >
            {t("confirm.action")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialog>
    </AlertDialogTrigger>
  )
}
