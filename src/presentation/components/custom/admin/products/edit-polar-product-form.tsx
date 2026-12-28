import { type JSX, use } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { OverlayTriggerStateContext } from "react-aria-components"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import { updatePolarProductMutation } from "~/src/integrations/polar/polar.products"
import type { Polar } from "~/src/integrations/polar/polar.types"
import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import { productZodSchemas } from "~/src/modules/product/product.zod"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { LocalizedTextAreaField } from "~/src/presentation/components/custom/admin/localized-text-area-field"
import { OptionField } from "~/src/presentation/components/custom/admin/option-field"
import { PolarProductFieldError } from "~/src/presentation/components/custom/admin/products/polar-product-field-error"
import { PolarProductTextField } from "~/src/presentation/components/custom/admin/products/polar-product-text-field"
import { DialogForm } from "~/src/presentation/components/custom/feedback/dialog-form"

export const EditPolarProductForm = ({ product }: { readonly product: Polar["catalogueProduct"] }): JSX.Element => {
  const t = useTranslations("pages.admin.products.form")
  const tStatus = useTranslations("pages.admin.products.table.statusLabels")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const dialog = use(OverlayTriggerStateContext)

  const update = useMutation({
    ...updatePolarProductMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async (_, { name }) => {
      await queryClient.invalidateQueries({ queryKey: POLAR.PRODUCT.QUERY_KEY })
      toast.success(t("saved", { product: name.trim() }))
      dialog?.close()
    },
  })

  const form = useForm({
    defaultValues: { description: product.description ?? "", name: product.name, visibility: product.visibility },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value: { visibility, ...fields } }) => {
      update.mutate({ ...fields, productId: product.id, ...(!product.statusLocked && { visibility }) })
    },

    validators: { onChange: productZodSchemas.editProductForm },
  })

  return (
    <DialogForm
      cancel={t("cancel")}
      confirm={t("save")}
      description={t("editDescription")}
      form={form}
      isPending={update.isPending}
      title={t("editTitle", { product: product.name })}
    >
      <form.Field name="name">{(field) => <PolarProductTextField field={field} label={t("name")} />}</form.Field>
      <form.Field name="description">
        {(field) => (
          <LocalizedTextAreaField field={field} id="polar-product-description" label={t("description")}>
            <PolarProductFieldError field={field} fieldId="polar-product-description" />
          </LocalizedTextAreaField>
        )}
      </form.Field>
      <form.Field name="visibility">
        {(field) => (
          <OptionField
            field={field}
            isDisabled={product.statusLocked}
            label={t("status")}
            options={POLAR.PRODUCT.VISIBILITIES.map((id) => ({ id, label: tStatus(id) }))}
            {...(product.statusLocked && { hint: t("statusLocked") })}
          />
        )}
      </form.Field>
    </DialogForm>
  )
}
