import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { Button } from "~/src/presentation/components/shadcn/button"
import { DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "~/src/presentation/components/shadcn/dialog"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"

interface PolarProductFormProps extends Readonly<ComponentProps<"form">> {
  readonly description: string
  readonly isPending: boolean
  readonly submitLabel: string
  readonly title: string
}

export const PolarProductForm = ({
  children,
  description,
  isPending,
  submitLabel,
  title,
  ...props
}: PolarProductFormProps): JSX.Element => {
  const t = useTranslations("pages.admin.products.form")

  return (
    <form className="flex flex-col gap-4" method="post" noValidate {...props}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <FieldGroup>{children}</FieldGroup>
      <DialogFooter>
        <DialogClose>{t("cancel")}</DialogClose>
        <Button isPending={isPending} type="submit">
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  )
}
