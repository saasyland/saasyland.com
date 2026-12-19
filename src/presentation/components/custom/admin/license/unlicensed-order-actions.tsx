import { type JSX, useState } from "react"

import { UserCheck } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { License } from "~/src/modules/license/license.types"

import { Dialog } from "~/src/presentation/components/shadcn/dialog"
import { DropdownMenuItem } from "~/src/presentation/components/shadcn/dropdown-menu"

import { AssignOrderForm } from "~/src/presentation/components/custom/admin/license/assign-order-form"
import { RowMenu } from "~/src/presentation/components/custom/data-grid/row-menu"

export const UnlicensedOrderActions = ({ row }: { readonly row: License["unlicensedOrder"] }): JSX.Element => {
  const t = useTranslations("dashboard.license.unlicensedOrders.assign")
  const [isOpen, setIsOpen] = useState(false)

  return (
    <div className="flex justify-end">
      <RowMenu label={t("menu", { order: row.id })}>
        <DropdownMenuItem
          onAction={() => {
            setIsOpen(true)
          }}
          textValue={t("open")}
        >
          <UserCheck aria-hidden />
          {t("open")}
        </DropdownMenuItem>
      </RowMenu>
      <Dialog className="sm:max-w-lg" isOpen={isOpen} onOpenChange={setIsOpen}>
        <AssignOrderForm
          onAssigned={() => {
            setIsOpen(false)
          }}
          order={row}
        />
      </Dialog>
    </div>
  )
}
