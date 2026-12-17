import type { JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { POLAR_PRODUCTS_QUERY_KEY, POLAR_PRODUCT_STATUS } from "~/src/integrations/polar/polar.constants"
import { type PolarCatalogueProduct, archivePolarProductMutation } from "~/src/integrations/polar/polar.products"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/src/presentation/components/shadcn/alert-dialog"

const ARCHIVE_ACTION = {
  ARCHIVE: "archive",
  RESTORE: "restore",
} as const

interface ArchivePolarProductDialogProps {
  readonly isOpen: boolean
  readonly onOpenChange: (isOpen: boolean) => void
  readonly product: PolarCatalogueProduct
}

export const ArchivePolarProductDialog = ({ isOpen, onOpenChange, product }: ArchivePolarProductDialogProps): JSX.Element => {
  const t = useTranslations("pages.admin.products.archive")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const action = product.status === POLAR_PRODUCT_STATUS.ARCHIVED ? ARCHIVE_ACTION.RESTORE : ARCHIVE_ACTION.ARCHIVE

  const archive = useMutation({
    ...archivePolarProductMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async (_, { archived }) => {
      await queryClient.invalidateQueries({ queryKey: POLAR_PRODUCTS_QUERY_KEY })
      toast.success(t(archived ? "archive.success" : "restore.success", { product: product.name }))
    },
  })

  return (
    <AlertDialog isOpen={isOpen} onOpenChange={onOpenChange}>
      <AlertDialogHeader>
        <AlertDialogTitle>{t(`${action}.title`, { product: product.name })}</AlertDialogTitle>
        <AlertDialogDescription>{t(`${action}.body`)}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
        <AlertDialogAction
          onPress={() => {
            archive.mutate({ archived: action === ARCHIVE_ACTION.ARCHIVE, productId: product.id })
          }}
          variant={action === ARCHIVE_ACTION.ARCHIVE ? "destructive" : "default"}
        >
          {t(`${action}.confirm`)}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialog>
  )
}
