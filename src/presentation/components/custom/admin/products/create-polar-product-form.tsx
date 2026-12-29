import { type JSX, use } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { OverlayTriggerStateContext } from "react-aria-components"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import { createPolarProductMutation } from "~/src/integrations/polar/polar.products"
import { fieldErrorsOf, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { newProductValues, productTerms } from "~/src/modules/product/product.form"
import { productZodSchemas } from "~/src/modules/product/product.zod"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { LocalizedTextAreaField } from "~/src/presentation/components/custom/admin/localized-text-area-field"
import { OptionField } from "~/src/presentation/components/custom/admin/option-field"
import { PolarProductFieldError } from "~/src/presentation/components/custom/admin/products/polar-product-field-error"
import { PolarProductTextField } from "~/src/presentation/components/custom/admin/products/polar-product-text-field"
import { DialogForm } from "~/src/presentation/components/custom/feedback/dialog-form"

export const CreatePolarProductForm = (): JSX.Element => {
  const t = useTranslations("pages.admin.products.form")
  const tStatus = useTranslations("pages.admin.products.table.statusLabels")
  const locale = getCurrentLocale()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const dialog = use(OverlayTriggerStateContext)

  const create = useMutation({
    ...createPolarProductMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async (_, { name }) => {
      await queryClient.invalidateQueries({ queryKey: POLAR.PRODUCT.QUERY_KEY })
      toast.success(t("created", { product: name.trim() }))
      dialog?.close()
    },
  })

  const form = useForm({
    defaultValues: newProductValues(),
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      create.mutate(productTerms({ locale, productForm: value }))
    },

    validators: {
      onChange: ({ value }) => fieldErrorsOf(productZodSchemas.createProduct.safeParse(productTerms({ locale, productForm: value }))),
    },
  })

  return (
    <DialogForm
      cancel={t("cancel")}
      confirm={t("create")}
      description={t("createDescription")}
      form={form}
      isPending={create.isPending}
      title={t("createTitle")}
    >
      <form.Field name="name">{(field) => <PolarProductTextField field={field} label={t("name")} />}</form.Field>
      <form.Field name="description">
        {(field) => (
          <LocalizedTextAreaField field={field} id="polar-product-description" label={t("description")}>
            <PolarProductFieldError field={field} fieldId="polar-product-description" />
          </LocalizedTextAreaField>
        )}
      </form.Field>
      <form.Field name="price">
        {(field) => (
          <PolarProductTextField
            field={field}
            hint={t("priceHint", { currency: DEFAULT_CURRENCY.CODE })}
            inputMode="decimal"
            label={t("price")}
            spellCheck={false}
          />
        )}
      </form.Field>
      <form.Field name="visibility">
        {(field) => (
          <OptionField field={field} label={t("status")} options={POLAR.PRODUCT.VISIBILITIES.map((id) => ({ id, label: tStatus(id) }))} />
        )}
      </form.Field>
    </DialogForm>
  )
}
