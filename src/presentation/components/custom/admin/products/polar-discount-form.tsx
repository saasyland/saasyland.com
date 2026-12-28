import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { POLAR } from "~/src/integrations/polar/polar.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"

import { usePolarDiscountForm } from "~/src/hooks/admin/use-polar-discount-form"

import { OptionField } from "~/src/presentation/components/custom/admin/option-field"
import { PolarDiscountTextField } from "~/src/presentation/components/custom/admin/products/polar-discount-text-field"
import { DialogForm } from "~/src/presentation/components/custom/feedback/dialog-form"

const DISCOUNT_TYPES = [POLAR.DISCOUNT.TYPE.PERCENTAGE, POLAR.DISCOUNT.TYPE.FIXED] as const

const DISCOUNT_DURATIONS = [POLAR.DISCOUNT.DURATION.ONCE, POLAR.DISCOUNT.DURATION.FOREVER, POLAR.DISCOUNT.DURATION.REPEATING] as const

export const PolarDiscountForm = (): JSX.Element => {
  const t = useTranslations("pages.admin.discounts.form")

  const { form, isPending } = usePolarDiscountForm()

  return (
    <DialogForm
      cancel={t("cancel")}
      confirm={t("create")}
      description={t("description")}
      form={form}
      isPending={isPending}
      title={t("title")}
    >
      <form.Field name="name">{(field) => <PolarDiscountTextField field={field} hint={t("nameHint")} label={t("name")} />}</form.Field>
      <form.Field name="code">
        {(field) => <PolarDiscountTextField field={field} hint={t("codeHint")} label={t("code")} spellCheck={false} />}
      </form.Field>
      <form.Field
        listeners={{
          onChange: () => {
            form.setFieldValue("amount", "")
          },
        }}
        name="amountType"
      >
        {(field) => <OptionField field={field} label={t("type")} options={DISCOUNT_TYPES.map((id) => ({ id, label: t(`types.${id}`) }))} />}
      </form.Field>
      <form.Subscribe selector={(state) => state.values.amountType}>
        {(amountType) => (
          <form.Field name="amount">
            {(field) => (
              <PolarDiscountTextField
                field={field}
                hint={t(`amountHints.${amountType}`, { currency: DEFAULT_CURRENCY.CODE })}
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
          <OptionField
            field={field}
            label={t("duration")}
            options={DISCOUNT_DURATIONS.map((id) => ({ id, label: t(`durations.${id}`) }))}
          />
        )}
      </form.Field>
      <form.Subscribe selector={(state) => state.values.duration === POLAR.DISCOUNT.DURATION.REPEATING}>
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
    </DialogForm>
  )
}
