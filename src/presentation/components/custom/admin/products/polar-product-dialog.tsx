import { type JSX, type ReactNode, type SubmitEvent, useId, useState } from "react"

import { type NumberFormatOptions, NumberParser } from "@internationalized/number"
import { useForm } from "@tanstack/react-form"
import { type UseMutationOptions, useMutation, useQueryClient } from "@tanstack/react-query"
import { Plus } from "lucide-react"
import { toast } from "sonner"
import { useFormatter, useLocale, useTranslations } from "use-intl/react"
import * as zod from "zod"

import { POLAR_PRODUCTS_QUERY_KEY, POLAR_PRODUCT_NAME_MIN_LENGTH, POLAR_PRODUCT_VISIBILITY } from "~/src/integrations/polar/polar.constants"
import {
  POLAR_PRODUCT_MINIMUM_PRICE,
  type PolarCatalogueProduct,
  type PolarProducts,
  createPolarProductMutation,
  polarProductZodSchemas,
  updatePolarProductMutation,
} from "~/src/integrations/polar/polar.products"
import { fieldErrorMessage, isFieldInvalid, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { CURRENCY_FORMAT, DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/src/presentation/components/shadcn/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/src/presentation/components/shadcn/select"
import { Textarea } from "~/src/presentation/components/shadcn/textarea"

import { ValidationFieldError } from "~/src/presentation/components/custom/validation-field-error"

const VISIBILITIES = [POLAR_PRODUCT_VISIBILITY.PUBLIC, POLAR_PRODUCT_VISIBILITY.PRIVATE, POLAR_PRODUCT_VISIBILITY.DRAFT] as const

const PRICE_INPUT_FORMAT: NumberFormatOptions = { currency: DEFAULT_CURRENCY_CODE, style: "currency" }

const newProductSchema = (locale: string) =>
  polarProductZodSchemas.createProduct.extend({
    price: zod
      .string()
      .transform((text) => new NumberParser(locale, PRICE_INPUT_FORMAT).parse(text))
      .pipe(polarProductZodSchemas.createProduct.shape.price),
  })

const NEW_PRODUCT: zod.input<ReturnType<typeof newProductSchema>> = {
  description: "",
  name: "",
  price: "",
  visibility: POLAR_PRODUCT_VISIBILITY.PUBLIC,
}

const editSchema = polarProductZodSchemas.createProduct.omit({ price: true })

type Visibility = PolarProducts["createProduct"]["visibility"]

interface ValidatedField {
  readonly state: { readonly meta: { readonly errors: readonly unknown[]; readonly isBlurred: boolean; readonly isValid: boolean } }
}

interface ProductField<TValue> extends ValidatedField {
  readonly name: string
  readonly state: ValidatedField["state"] & { readonly value: TValue }
  handleBlur: () => void
  handleChange: (value: TValue) => void
}

const FieldMessage = ({ field, id }: { readonly field: ValidatedField; readonly id: string }): JSX.Element | undefined => {
  const format = useFormatter()

  if (!isFieldInvalid(field)) {
    return
  }

  return (
    <ValidationFieldError
      id={`${id}-error`}
      message={fieldErrorMessage(field.state.meta.errors)}
      namespace="pages.admin.products.form.validations"
      params={{
        nameTooShort: { min: POLAR_PRODUCT_NAME_MIN_LENGTH },
        priceTooLow: { min: format.number(POLAR_PRODUCT_MINIMUM_PRICE, CURRENCY_FORMAT) },
      }}
    />
  )
}

const ProductTextField = ({
  field,
  id,
  label,
  multiline = false,
}: {
  readonly field: ProductField<string>
  readonly id: string
  readonly label: string
  readonly multiline?: boolean
}): JSX.Element => {
  const control = {
    "aria-describedby": `${id}-error`,
    "aria-invalid": isFieldInvalid(field),
    id,
    name: field.name,
    onBlur: field.handleBlur,
    value: field.state.value,
  }

  return (
    <Field data-invalid={isFieldInvalid(field)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {multiline && (
        <Textarea
          {...control}
          onChange={(event) => {
            field.handleChange(event.target.value)
          }}
        />
      )}
      {!multiline && (
        <Input
          {...control}
          onChange={(event) => {
            field.handleChange(event.target.value)
          }}
        />
      )}
      <FieldMessage field={field} id={id} />
    </Field>
  )
}

const PriceField = ({ field, id }: { readonly field: ProductField<string>; readonly id: string }): JSX.Element => {
  const t = useTranslations("pages.admin.products.form")

  return (
    <Field data-invalid={isFieldInvalid(field)}>
      <FieldLabel htmlFor={id}>{t("price")}</FieldLabel>
      <Input
        aria-describedby={`${id}-hint ${id}-error`}
        aria-invalid={isFieldInvalid(field)}
        id={id}
        inputMode="decimal"
        name={field.name}
        onBlur={field.handleBlur}
        onChange={(event) => {
          field.handleChange(event.target.value)
        }}
        spellCheck={false}
        value={field.state.value}
      />
      <FieldDescription id={`${id}-hint`}>{t("priceHint", { currency: DEFAULT_CURRENCY_CODE })}</FieldDescription>
      <FieldMessage field={field} id={id} />
    </Field>
  )
}

interface VisibilityFieldProps {
  readonly isLocked?: boolean
  readonly onChange: (visibility: Visibility) => void
  readonly value: Visibility
}

const VisibilityField = ({ isLocked = false, onChange, value }: VisibilityFieldProps): JSX.Element => {
  const t = useTranslations("pages.admin.products")
  const id = useId()

  return (
    <Field>
      <Select
        aria-describedby={`${id}-locked`}
        className="w-full"
        fieldLabel={t("form.status")}
        isDisabled={isLocked}
        onChange={(key) => {
          onChange(polarProductZodSchemas.createProduct.shape.visibility.parse(key))
        }}
        value={value}
      >
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {VISIBILITIES.map((visibility) => (
            <SelectItem id={visibility} key={visibility}>
              {t(`table.statusLabels.${visibility}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {isLocked && <FieldDescription id={`${id}-locked`}>{t("form.statusLocked")}</FieldDescription>}
    </Field>
  )
}

interface ProductFormProps {
  readonly children: ReactNode
  readonly description: string
  readonly isPending: boolean
  readonly onSubmit: (event: SubmitEvent<HTMLFormElement>) => void
  readonly submitLabel: string
  readonly title: string
}

const ProductForm = ({ children, description, isPending, onSubmit, submitLabel, title }: ProductFormProps): JSX.Element => {
  const t = useTranslations("pages.admin.products.form")

  return (
    <form className="flex flex-col gap-4" method="post" noValidate onSubmit={onSubmit}>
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

const useSavedProduct = ({
  message,
  onSaved,
}: {
  readonly message: "created" | "saved"
  readonly onSaved: () => void
}): Pick<UseMutationOptions<unknown, Error, { readonly name: string }>, "onError" | "onSuccess"> => {
  const t = useTranslations("pages.admin.products.form")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  return {
    onError: (error: Error): void => {
      toast.error(errorMessage(error))
    },

    onSuccess: async (_: unknown, { name }: { readonly name: string }): Promise<void> => {
      await queryClient.invalidateQueries({ queryKey: POLAR_PRODUCTS_QUERY_KEY })
      toast.success(t(message, { product: name.trim() }))
      onSaved()
    },
  }
}

const CreateProductForm = ({ onCreated }: { readonly onCreated: () => void }): JSX.Element => {
  const t = useTranslations("pages.admin.products.form")
  const id = useId()
  const locale = useLocale()
  const productSchema = newProductSchema(locale)
  const create = useMutation({ ...createPolarProductMutation, ...useSavedProduct({ message: "created", onSaved: onCreated }) })

  const form = useForm({
    defaultValues: NEW_PRODUCT,
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      create.mutate(productSchema.parse(value))
    },

    validators: { onChange: productSchema },
  })

  return (
    <ProductForm
      description={t("createDescription")}
      isPending={create.isPending}
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
      submitLabel={t("create")}
      title={t("createTitle")}
    >
      <form.Field name="name">{(field) => <ProductTextField field={field} id={`${id}-name`} label={t("name")} />}</form.Field>
      <form.Field name="description">
        {(field) => <ProductTextField field={field} id={`${id}-description`} label={t("description")} multiline />}
      </form.Field>
      <form.Field name="price">{(field) => <PriceField field={field} id={`${id}-price`} />}</form.Field>
      <form.Field name="visibility">{(field) => <VisibilityField onChange={field.handleChange} value={field.state.value} />}</form.Field>
    </ProductForm>
  )
}

const EditProductForm = ({ onSaved, product }: { readonly onSaved: () => void; readonly product: PolarCatalogueProduct }): JSX.Element => {
  const t = useTranslations("pages.admin.products.form")
  const id = useId()
  const update = useMutation({ ...updatePolarProductMutation, ...useSavedProduct({ message: "saved", onSaved }) })

  const form = useForm({
    defaultValues: { description: product.description ?? "", name: product.name, visibility: product.visibility },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value: { visibility, ...fields } }) => {
      update.mutate({ ...fields, productId: product.id, ...(!product.statusLocked && { visibility }) })
    },

    validators: { onChange: editSchema },
  })

  return (
    <ProductForm
      description={t("editDescription")}
      isPending={update.isPending}
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
      submitLabel={t("save")}
      title={t("editTitle", { product: product.name })}
    >
      <form.Field name="name">{(field) => <ProductTextField field={field} id={`${id}-name`} label={t("name")} />}</form.Field>
      <form.Field name="description">
        {(field) => <ProductTextField field={field} id={`${id}-description`} label={t("description")} multiline />}
      </form.Field>
      <form.Field name="visibility">
        {(field) => <VisibilityField isLocked={product.statusLocked} onChange={field.handleChange} value={field.state.value} />}
      </form.Field>
    </ProductForm>
  )
}

interface PolarProductDialogProps {
  readonly isOpen: boolean
  readonly onOpenChange: (isOpen: boolean) => void
  readonly product: PolarCatalogueProduct
}

export const EditPolarProductDialog = ({ isOpen, onOpenChange, product }: PolarProductDialogProps): JSX.Element => (
  <Dialog className="sm:max-w-lg" isOpen={isOpen} onOpenChange={onOpenChange}>
    <EditProductForm
      onSaved={() => {
        onOpenChange(false)
      }}
      product={product}
    />
  </Dialog>
)

export const NewPolarProductButton = (): JSX.Element => {
  const t = useTranslations("pages.admin.products.actions")
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <Button
        className="h-10 gap-2 whitespace-nowrap"
        onPress={() => {
          setIsOpen(true)
        }}
        size="sm"
      >
        <Plus aria-hidden className="size-4" />
        {t("new")}
      </Button>
      <Dialog className="sm:max-w-lg" isOpen={isOpen} onOpenChange={setIsOpen}>
        <CreateProductForm
          onCreated={() => {
            setIsOpen(false)
          }}
        />
      </Dialog>
    </>
  )
}
