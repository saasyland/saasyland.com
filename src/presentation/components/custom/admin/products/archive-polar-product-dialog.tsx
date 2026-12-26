import type { ComponentProps, JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { POLAR_PRODUCTS_QUERY_KEY, POLAR_PRODUCT_STATUS } from "~/src/integrations/polar/polar.constants"
import { type PolarCatalogueProduct, archivePolarProductMutation } from "~/src/integrations/polar/polar.products"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { ConfirmDialog } from "~/src/presentation/components/custom/feedback/confirm-dialog"

const ARCHIVE_ACTION = {
  ARCHIVE: "archive",
  RESTORE: "restore",
} as const

interface ArchivePolarProductDialogProps extends Pick<ComponentProps<typeof ConfirmDialog>, "isOpen" | "onOpenChange"> {
  readonly product: PolarCatalogueProduct
}

export const ArchivePolarProductDialog = ({ product, ...props }: ArchivePolarProductDialogProps): JSX.Element => {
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
      toast.success(archived ? t("archive.success", { product: product.name }) : t("restore.success", { product: product.name }))
    },
  })

  return (
    <ConfirmDialog
      {...props}
      cancel={t("cancel")}
      confirm={t(`${action}.confirm`)}
      description={t(`${action}.body`)}
      onPress={() => {
        archive.mutate({ archived: action === ARCHIVE_ACTION.ARCHIVE, productId: product.id })
      }}
      variant={action === ARCHIVE_ACTION.ARCHIVE ? "destructive" : "default"}
      title={t(`${action}.title`, { product: product.name })}
    />
  )
}
