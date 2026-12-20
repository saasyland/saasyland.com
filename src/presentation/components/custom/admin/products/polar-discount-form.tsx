import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { POLAR_DISCOUNT_DURATION, POLAR_DISCOUNT_TYPE } from "~/src/integrations/polar/polar.constants"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"

import { usePolarDiscountForm } from "~/src/hooks/use-polar-discount-form"

import { Button } from "~/src/presentation/components/shadcn/button"
import { DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "~/src/presentation/components/shadcn/dialog"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"

import { OptionField } from "~/src/presentation/components/custom/admin/option-field"
import { PolarDiscountTextField } from "~/src/presentation/components/custom/admin/products/polar-discount-text-field"

const DISCOUNT_TYPES = [POLAR_DISCOUNT_TYPE.PERCENTAGE, POLAR_DISCOUNT_TYPE.FIXED] as const

const DISCOUNT_DURATIONS = [POLAR_DISCOUNT_DURATION.ONCE, POLAR_DISCOUNT_DURATION.FOREVER, POLAR_DISCOUNT_DURATION.REPEATING] as const

export const PolarDiscountForm = ({ onCreated }: { readonly onCreated: () => void }): JSX.Element => {
  const t = useTranslations("pages.admin.discounts.form")

  const { form, isPending } = usePolarDiscountForm(onCreated)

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
        <form.Field name="name">{(field) => <PolarDiscountTextField field={field} hint={t("nameHint")} label={t("name")} />}</form.Field>
        <form.Field name="code">
          {(field) => <PolarDiscountTextField field={field} hint={t("codeHint")} label={t("code")} spellCheck={false} />}
        </form.Field>
        <form.Field name="amountType">
          {(field) => (
            <OptionField
              label={t("type")}
              onChange={(amountType) => {
                field.handleChange(amountType)
                form.setFieldValue("amount", "")
              }}
              options={DISCOUNT_TYPES}
              value={field.state.value}
            >
              {(option) => t(`types.${option}`)}
            </OptionField>
          )}
        </form.Field>
        <form.Subscribe selector={(state) => state.values.amountType}>
          {(amountType) => (
            <form.Field name="amount">
              {(field) => (
                <PolarDiscountTextField
                  field={field}
                  hint={t(`amountHints.${amountType}`, { currency: DEFAULT_CURRENCY_CODE })}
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
            <OptionField label={t("duration")} onChange={field.handleChange} options={DISCOUNT_DURATIONS} value={field.state.value}>
              {(option) => t(`durations.${option}`)}
            </OptionField>
          )}
        </form.Field>
        <form.Subscribe selector={(state) => state.values.duration === POLAR_DISCOUNT_DURATION.REPEATING}>
          {(isRepeating) =>
            isRepeating && (
              <form.Field name="months">
                {(field) => <PolarDiscountTextField field={field} inputMode="numeric" label={t("months")} spellCheck={false} />}
              </form.Field>
            )
          }
        </form.Subscribe>
        <form.Field name="maxRedemptions">
          {(field) => (
            <PolarDiscountTextField
              field={field}
              hint={t("maxRedemptionsHint")}
              inputMode="numeric"
              label={t("maxRedemptions")}
              spellCheck={false}
            />
          )}
        </form.Field>
        <form.Field name="endsOn">
          {(field) => <PolarDiscountTextField field={field} hint={t("endsOnHint")} label={t("endsOn")} type="date" />}
        </form.Field>
      </FieldGroup>
      <DialogFooter>
        <DialogClose>{t("cancel")}</DialogClose>
        <Button isPending={isPending} type="submit">
          {t("create")}
        </Button>
      </DialogFooter>
    </form>
  )
}
