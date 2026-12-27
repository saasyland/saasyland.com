import { type JSX, useState } from "react"

import { Trash2 } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { PolarDiscountCode } from "~/src/integrations/polar/polar.discounts"

import { DropdownMenuItem } from "~/src/presentation/components/shadcn/dropdown-menu"

import { DeletePolarDiscountDialog } from "~/src/presentation/components/custom/admin/products/delete-polar-discount-dialog"
import { RowMenu } from "~/src/presentation/components/custom/data-grid/row-menu"

export const PolarDiscountActions = ({ discount }: { readonly discount: PolarDiscountCode }): JSX.Element => {
  const t = useTranslations("pages.admin.discounts.actions")
  const [isDeleting, setIsDeleting] = useState(false)

  return (
    <div className="flex justify-end">
      <RowMenu label={t("menu", { code: discount.code })}>
        <DropdownMenuItem
          onAction={() => {
            setIsDeleting(true)
          }}
          textValue={t("delete")}
          variant="destructive"
        >
          <Trash2 aria-hidden />
          {t("delete")}
        </DropdownMenuItem>
      </RowMenu>
      <DeletePolarDiscountDialog discount={discount} isOpen={isDeleting} onOpenChange={setIsDeleting} />
    </div>
  )
}
