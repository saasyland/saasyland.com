import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useLocale, useTranslations } from "use-intl/react"

import { POLAR_PRODUCTS_QUERY_KEY, POLAR_PRODUCT_VISIBILITY } from "~/src/integrations/polar/polar.constants"
import { createPolarProductMutation } from "~/src/integrations/polar/polar.products"
import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { type NewPolarProductValues, newPolarProductSchema } from "~/src/modules/product/product.form"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { LocalizedTextAreaField } from "~/src/presentation/components/custom/admin/localized-text-area-field"
import { PolarProductFieldError } from "~/src/presentation/components/custom/admin/products/polar-product-field-error"
import { PolarProductForm } from "~/src/presentation/components/custom/admin/products/polar-product-form"
import { PolarProductTextField } from "~/src/presentation/components/custom/admin/products/polar-product-text-field"
import { PolarProductVisibilityField } from "~/src/presentation/components/custom/admin/products/polar-product-visibility-field"

const NEW_PRODUCT: NewPolarProductValues = {
  description: "",
  name: "",
  price: "",
  visibility: POLAR_PRODUCT_VISIBILITY.PUBLIC,
}

export const CreatePolarProductForm = ({ onCreated }: { readonly onCreated: () => void }): JSX.Element => {
  const t = useTranslations("pages.admin.products.form")
  const productSchema = newPolarProductSchema(useLocale())
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const create = useMutation({
    ...createPolarProductMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async (_, { name }) => {
      await queryClient.invalidateQueries({ queryKey: POLAR_PRODUCTS_QUERY_KEY })
      toast.success(t("created", { product: name.trim() }))
      onCreated()
    },
  })

  const form = useForm({
    defaultValues: NEW_PRODUCT,
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      create.mutate(productSchema.parse(value))
    },

    validators: { onChange: productSchema },
  })

  return (
    <PolarProductForm
      description={t("createDescription")}
      isPending={create.isPending}
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
      submitLabel={t("create")}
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
            hint={t("priceHint", { currency: DEFAULT_CURRENCY_CODE })}
            inputMode="decimal"
            label={t("price")}
            spellCheck={false}
          />
        )}
      </form.Field>
      <form.Field name="visibility">
        {(field) => <PolarProductVisibilityField onChange={field.handleChange} value={field.state.value} />}
      </form.Field>
    </PolarProductForm>
  )
}
