import { type JSX, useState } from "react"

import { Plus } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Dialog, DialogTrigger } from "~/src/presentation/components/shadcn/dialog"

import { CreatePolarProductForm } from "~/src/presentation/components/custom/admin/products/create-polar-product-form"

export const NewPolarProductButton = (): JSX.Element => {
  const t = useTranslations("pages.admin.products.actions")
  const [isOpen, setIsOpen] = useState(false)

  return (
    <DialogTrigger isOpen={isOpen} onOpenChange={setIsOpen}>
      <Button className="h-10 gap-2 whitespace-nowrap" size="sm">
        <Plus aria-hidden className="size-4" />
        {t("new")}
      </Button>
      <Dialog className="sm:max-w-lg">
        <CreatePolarProductForm
          onCreated={() => {
            setIsOpen(false)
          }}
        />
      </Dialog>
    </DialogTrigger>
  )
}
