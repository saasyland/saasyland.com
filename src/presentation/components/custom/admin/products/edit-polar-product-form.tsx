import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { POLAR_PRODUCTS_QUERY_KEY } from "~/src/integrations/polar/polar.constants"
import { type PolarCatalogueProduct, polarProductZodSchemas, updatePolarProductMutation } from "~/src/integrations/polar/polar.products"
import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { LocalizedTextAreaField } from "~/src/presentation/components/custom/admin/localized-text-area-field"
import { PolarProductFieldError } from "~/src/presentation/components/custom/admin/products/polar-product-field-error"
import { PolarProductForm } from "~/src/presentation/components/custom/admin/products/polar-product-form"
import { PolarProductTextField } from "~/src/presentation/components/custom/admin/products/polar-product-text-field"
import { PolarProductVisibilityField } from "~/src/presentation/components/custom/admin/products/polar-product-visibility-field"

const editSchema = polarProductZodSchemas.createProduct.omit({ price: true })

interface EditPolarProductFormProps {
  readonly onSaved: () => void
  readonly product: PolarCatalogueProduct
}

export const EditPolarProductForm = ({ onSaved, product }: EditPolarProductFormProps): JSX.Element => {
  const t = useTranslations("pages.admin.products.form")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const update = useMutation({
    ...updatePolarProductMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async (_, { name }) => {
      await queryClient.invalidateQueries({ queryKey: POLAR_PRODUCTS_QUERY_KEY })
      toast.success(t("saved", { product: name.trim() }))
      onSaved()
    },
  })

  const form = useForm({
    defaultValues: { description: product.description ?? "", name: product.name, visibility: product.visibility },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value: { visibility, ...fields } }) => {
      update.mutate({ ...fields, productId: product.id, ...(!product.statusLocked && { visibility }) })
    },

    validators: { onChange: editSchema },
  })

  return (
    <PolarProductForm
      description={t("editDescription")}
      isPending={update.isPending}
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
      submitLabel={t("save")}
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
        {(field) => <PolarProductVisibilityField isLocked={product.statusLocked} onChange={field.handleChange} value={field.state.value} />}
      </form.Field>
    </PolarProductForm>
  )
}
