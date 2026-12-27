import { type JSX, useState } from "react"

import { Archive, ArchiveRestore, Pencil } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { POLAR_PRODUCT_STATUS } from "~/src/integrations/polar/polar.constants"
import type { PolarCatalogueProduct } from "~/src/integrations/polar/polar.products"

import { Dialog } from "~/src/presentation/components/shadcn/dialog"
import { DropdownMenuItem, DropdownMenuSeparator } from "~/src/presentation/components/shadcn/dropdown-menu"

import { ArchivePolarProductDialog } from "~/src/presentation/components/custom/admin/products/archive-polar-product-dialog"
import { EditPolarProductForm } from "~/src/presentation/components/custom/admin/products/edit-polar-product-form"
import { RowMenu } from "~/src/presentation/components/custom/data-grid/row-menu"

const PRODUCT_DIALOG = {
  ARCHIVE: "archive",
  EDIT: "edit",
} as const

export const PolarProductActions = ({ product }: { readonly product: PolarCatalogueProduct }): JSX.Element => {
  const t = useTranslations("pages.admin.products.actions")
  const [dialog, setDialog] = useState<(typeof PRODUCT_DIALOG)[keyof typeof PRODUCT_DIALOG]>()
  const isArchived = product.status === POLAR_PRODUCT_STATUS.ARCHIVED

  const closeDialog = (): void => {
    setDialog(undefined)
  }

  return (
    <div className="flex justify-end">
      <RowMenu label={t("menu", { product: product.name })}>
        <DropdownMenuItem
          onAction={() => {
            setDialog(PRODUCT_DIALOG.EDIT)
          }}
          textValue={t("edit")}
        >
          <Pencil aria-hidden />
          {t("edit")}
        </DropdownMenuItem>
        {!product.statusLocked && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onAction={() => {
                setDialog(PRODUCT_DIALOG.ARCHIVE)
              }}
              textValue={isArchived ? t("restore") : t("archive")}
              variant={isArchived ? "default" : "destructive"}
            >
              {isArchived ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
              {isArchived ? t("restore") : t("archive")}
            </DropdownMenuItem>
          </>
        )}
      </RowMenu>
      <Dialog className="sm:max-w-lg" isOpen={dialog === PRODUCT_DIALOG.EDIT} onOpenChange={closeDialog}>
        <EditPolarProductForm onSaved={closeDialog} product={product} />
      </Dialog>
      <ArchivePolarProductDialog isOpen={dialog === PRODUCT_DIALOG.ARCHIVE} onOpenChange={closeDialog} product={product} />
    </div>
  )
}
