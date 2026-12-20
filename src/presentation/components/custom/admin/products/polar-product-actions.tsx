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

export const PolarProductActions = ({ row }: { readonly row: PolarCatalogueProduct }): JSX.Element => {
  const t = useTranslations("pages.admin.products.actions")
  const [isEditing, setIsEditing] = useState(false)
  const [isArchiving, setIsArchiving] = useState(false)
  const isArchived = row.status === POLAR_PRODUCT_STATUS.ARCHIVED

  return (
    <div className="flex justify-end">
      <RowMenu label={t("menu", { product: row.name })}>
        <DropdownMenuItem
          onAction={() => {
            setIsEditing(true)
          }}
          textValue={t("edit")}
        >
          <Pencil aria-hidden />
          {t("edit")}
        </DropdownMenuItem>
        {!row.statusLocked && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onAction={() => {
                setIsArchiving(true)
              }}
              textValue={t(isArchived ? "restore" : "archive")}
              variant={isArchived ? "default" : "destructive"}
            >
              {isArchived ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
              {t(isArchived ? "restore" : "archive")}
            </DropdownMenuItem>
          </>
        )}
      </RowMenu>
      <Dialog className="sm:max-w-lg" isOpen={isEditing} onOpenChange={setIsEditing}>
        <EditPolarProductForm
          onSaved={() => {
            setIsEditing(false)
          }}
          product={row}
        />
      </Dialog>
      <ArchivePolarProductDialog isOpen={isArchiving} onOpenChange={setIsArchiving} product={row} />
    </div>
  )
}
