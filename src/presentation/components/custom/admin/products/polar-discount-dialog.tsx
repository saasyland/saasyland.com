import { type ComponentProps, type JSX, type ReactNode, useId, useState } from "react"

import { parseDate } from "@internationalized/date"
import { type NumberFormatOptions, NumberParser } from "@internationalized/number"
import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { Plus } from "lucide-react"
import { toast } from "sonner"
import { useFormatter, useLocale, useTimeZone, useTranslations } from "use-intl/react"
import * as zod from "zod"

import {
  POLAR_DISCOUNTS_QUERY_KEY,
  POLAR_DISCOUNT_CODE_MAX_LENGTH,
  POLAR_DISCOUNT_CODE_MIN_LENGTH,
  POLAR_DISCOUNT_DURATION,
  POLAR_DISCOUNT_PERCENT_RANGE,
  POLAR_DISCOUNT_TYPE,
  POLAR_DISCOUNT_VALIDATION,
} from "~/src/integrations/polar/polar.constants"
import {
  POLAR_DISCOUNT_MINIMUM_AMOUNT,
  type PolarDiscounts,
  createPolarDiscountMutation,
  polarDiscountZodSchemas,
  polarDiscountsQuery,
} from "~/src/integrations/polar/polar.discounts"
import { fieldErrorMessage, isFieldInvalid, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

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

import { ValidationFieldError } from "~/src/presentation/components/custom/validation-field-error"

type DiscountType = (typeof POLAR_DISCOUNT_TYPE)[keyof typeof POLAR_DISCOUNT_TYPE]

type DiscountDuration = (typeof POLAR_DISCOUNT_DURATION)[keyof typeof POLAR_DISCOUNT_DURATION]

interface DiscountForm {
  amount: string
  amountType: DiscountType
  code: string
  duration: DiscountDuration
  endsOn: string
  maxRedemptions: string
  months: string
  name: string
}

const EMPTY_DISCOUNT: DiscountForm = {
  amount: "",
  amountType: POLAR_DISCOUNT_TYPE.PERCENTAGE,
  code: "",
  duration: POLAR_DISCOUNT_DURATION.ONCE,
  endsOn: "",
  maxRedemptions: "",
  months: "",
  name: "",
}

const DISCOUNT_TYPES = [POLAR_DISCOUNT_TYPE.PERCENTAGE, POLAR_DISCOUNT_TYPE.FIXED] as const

const DISCOUNT_DURATIONS = [POLAR_DISCOUNT_DURATION.ONCE, POLAR_DISCOUNT_DURATION.FOREVER, POLAR_DISCOUNT_DURATION.REPEATING] as const

const AMOUNT_INPUT_FORMATS: Readonly<Record<DiscountType, NumberFormatOptions>> = {
  [POLAR_DISCOUNT_TYPE.FIXED]: { currency: DEFAULT_CURRENCY_CODE, style: "currency" },
  [POLAR_DISCOUNT_TYPE.PERCENTAGE]: { maximumFractionDigits: 0 },
}

const LAST_MOMENT_OF_DAY_MS = 1

const endOfDay = ({ date, timeZone }: { readonly date: string; readonly timeZone: string }): string =>
  new Date(parseDate(date).add({ days: 1 }).toDate(timeZone).getTime() - LAST_MOMENT_OF_DAY_MS).toISOString()

interface DiscountContext {
  readonly locale: string
  readonly timeZone: string
}

const discountTerms = ({
  context: { locale, timeZone },
  value,
}: {
  readonly context: DiscountContext
  readonly value: DiscountForm
}): PolarDiscounts["createDiscount"] => ({
  amount: new NumberParser(locale, AMOUNT_INPUT_FORMATS[value.amountType]).parse(value.amount),
  amountType: value.amountType,
  code: value.code,
  duration: value.duration,
  ...(value.endsOn !== "" && { endsAt: endOfDay({ date: value.endsOn, timeZone }) }),
  ...(value.maxRedemptions !== "" && { maxRedemptions: Number(value.maxRedemptions) }),
  ...(value.duration === POLAR_DISCOUNT_DURATION.REPEATING && value.months !== "" && { months: Number(value.months) }),
  name: value.name,
})

const discountErrors = ({
  context,
  takenCodes,
  value,
}: {
  readonly context: DiscountContext
  readonly takenCodes: ReadonlySet<string>
  readonly value: DiscountForm
}): Record<string, string> => {
  const issues = polarDiscountZodSchemas.createDiscount.safeParse(discountTerms({ context, value })).error?.issues ?? []
  const errors = Object.fromEntries(issues.map(({ message, path: [field] }) => [String(field), message]))

  if (errors["code"] === undefined && takenCodes.has(value.code.trim().toLowerCase())) {
    return { ...errors, code: POLAR_DISCOUNT_VALIDATION.CODE_TAKEN }
  }

  return errors
}

interface ValidatedField<TValue> {
  readonly name: string
  readonly state: {
    readonly meta: { readonly errors: readonly unknown[]; readonly isBlurred: boolean; readonly isValid: boolean }
    readonly value: TValue
  }
  handleBlur: () => void
  handleChange: (value: TValue) => void
}

interface FieldMeta {
  readonly state: { readonly meta: { readonly errors: readonly unknown[]; readonly isBlurred: boolean; readonly isValid: boolean } }
}

const FieldMessage = ({ field, id }: { readonly field: FieldMeta; readonly id: string }): JSX.Element | undefined => {
  const format = useFormatter()

  if (!isFieldInvalid(field)) {
    return
  }

  return (
    <ValidationFieldError
      id={`${id}-error`}
      message={fieldErrorMessage(field.state.meta.errors)}
      namespace="pages.admin.discounts.form.validations"
      params={{
        amountTooLow: { min: format.number(POLAR_DISCOUNT_MINIMUM_AMOUNT, CURRENCY_FORMAT) },
        codeFormat: { max: POLAR_DISCOUNT_CODE_MAX_LENGTH, min: POLAR_DISCOUNT_CODE_MIN_LENGTH },
        percentRange: { max: POLAR_DISCOUNT_PERCENT_RANGE.MAX, min: POLAR_DISCOUNT_PERCENT_RANGE.MIN },
      }}
    />
  )
}

interface TextFieldProps {
  readonly field: ValidatedField<string>
  readonly hint?: string
  readonly id: string
  readonly inputMode?: ComponentProps<"input">["inputMode"]
  readonly label: string
  readonly spellCheck?: ComponentProps<"input">["spellCheck"]
  readonly type?: "date"
}

const TextField = ({ field, hint, id, inputMode, label, spellCheck, type }: TextFieldProps): JSX.Element => (
  <Field data-invalid={isFieldInvalid(field)}>
    <FieldLabel htmlFor={id}>{label}</FieldLabel>
    <Input
      aria-describedby={`${id}-hint ${id}-error`}
      aria-invalid={isFieldInvalid(field)}
      id={id}
      inputMode={inputMode}
      name={field.name}
      onBlur={field.handleBlur}
      onChange={(event) => {
        field.handleChange(event.target.value)
      }}
      spellCheck={spellCheck}
      type={type}
      value={field.state.value}
    />
    {hint !== undefined && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
    <FieldMessage field={field} id={id} />
  </Field>
)

interface ChoiceFieldProps<TOption extends string> {
  readonly children: (option: TOption) => ReactNode
  readonly label: string
  readonly onChange: (option: TOption) => void
  readonly options: readonly TOption[]
  readonly value: TOption
}

const ChoiceField = <TOption extends string>({ children, label, onChange, options, value }: ChoiceFieldProps<TOption>): JSX.Element => (
  <Field>
    <Select
      className="w-full"
      fieldLabel={label}
      onChange={(key) => {
        onChange(zod.literal(options).parse(key))
      }}
      value={value}
    >
      <SelectTrigger className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem id={option} key={option}>
            {children(option)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  </Field>
)

const DiscountFormFields = ({
  onCreated,
  takenCodes,
}: {
  readonly onCreated: () => void
  readonly takenCodes: ReadonlySet<string>
}): JSX.Element => {
  const t = useTranslations("pages.admin.discounts.form")
  const id = useId()
  const locale = useLocale()
  const timeZone = useTimeZone() ?? I18N.DEFAULT_TIMEZONE
  const context = { locale, timeZone }
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const create = useMutation({
    ...createPolarDiscountMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async (_, { code }) => {
      await queryClient.invalidateQueries({ queryKey: POLAR_DISCOUNTS_QUERY_KEY })
      toast.success(t("created", { code: code.trim() }))
      onCreated()
    },
  })

  const form = useForm({
    defaultValues: EMPTY_DISCOUNT,
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      create.mutate(discountTerms({ context, value }))
    },

    validators: { onChange: ({ value }) => ({ fields: discountErrors({ context, takenCodes, value }) }) },
  })

  return (
    <form
      className="flex flex-col gap-4"
      method="post"
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
    >
      <DialogHeader>
        <DialogTitle>{t("title")}</DialogTitle>
        <DialogDescription>{t("description")}</DialogDescription>
      </DialogHeader>
      <FieldGroup>
        <form.Field name="name">
          {(field) => <TextField field={field} hint={t("nameHint")} id={`${id}-name`} label={t("name")} />}
        </form.Field>
        <form.Field name="code">
          {(field) => <TextField field={field} hint={t("codeHint")} id={`${id}-code`} label={t("code")} spellCheck={false} />}
        </form.Field>
        <form.Field name="amountType">
          {(field) => (
            <ChoiceField
              label={t("type")}
              onChange={(amountType) => {
                field.handleChange(amountType)
                form.setFieldValue("amount", "")
              }}
              options={DISCOUNT_TYPES}
              value={field.state.value}
            >
              {(option) => t(`types.${option}`)}
            </ChoiceField>
          )}
        </form.Field>
        <form.Subscribe selector={(state) => state.values.amountType}>
          {(amountType) => (
            <form.Field name="amount">
              {(field) => (
                <TextField
                  field={field}
                  hint={t(`amountHints.${amountType}`, { currency: DEFAULT_CURRENCY_CODE })}
                  id={`${id}-amount`}
                  inputMode="decimal"
                  label={t(`amounts.${amountType}`)}
                  spellCheck={false}
                />
              )}
            </form.Field>
          )}
        </form.Subscribe>
        <form.Field name="duration">
          {(field) => (
            <ChoiceField label={t("duration")} onChange={field.handleChange} options={DISCOUNT_DURATIONS} value={field.state.value}>
              {(option) => t(`durations.${option}`)}
            </ChoiceField>
          )}
        </form.Field>
        <form.Subscribe selector={(state) => state.values.duration === POLAR_DISCOUNT_DURATION.REPEATING}>
          {(isRepeating) =>
            isRepeating && (
              <form.Field name="months">
                {(field) => <TextField field={field} id={`${id}-months`} inputMode="numeric" label={t("months")} spellCheck={false} />}
              </form.Field>
            )
          }
        </form.Subscribe>
        <form.Field name="maxRedemptions">
          {(field) => (
            <TextField
              field={field}
              hint={t("maxRedemptionsHint")}
              id={`${id}-max-redemptions`}
              inputMode="numeric"
              label={t("maxRedemptions")}
              spellCheck={false}
            />
          )}
        </form.Field>
        <form.Field name="endsOn">
          {(field) => <TextField field={field} hint={t("endsOnHint")} id={`${id}-ends-on`} label={t("endsOn")} type="date" />}
        </form.Field>
      </FieldGroup>
      <DialogFooter>
        <DialogClose>{t("cancel")}</DialogClose>
        <Button isPending={create.isPending} type="submit">
          {t("create")}
        </Button>
      </DialogFooter>
    </form>
  )
}

export const NewPolarDiscountButton = (): JSX.Element => {
  const t = useTranslations("pages.admin.discounts.actions")
  const [isOpen, setIsOpen] = useState(false)
  const { discounts } = useSuspenseQuery(polarDiscountsQuery).data
  const takenCodes = new Set(discounts.map(({ code }) => code.toLowerCase()))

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
        <DiscountFormFields
          onCreated={() => {
            setIsOpen(false)
          }}
          takenCodes={takenCodes}
        />
      </Dialog>
    </>
  )
}
