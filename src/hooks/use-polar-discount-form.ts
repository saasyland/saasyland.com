import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { useLocale, useTimeZone, useTranslations } from "use-intl/react"

import { POLAR_DISCOUNTS_QUERY_KEY, POLAR_DISCOUNT_DURATION, POLAR_DISCOUNT_TYPE } from "~/src/integrations/polar/polar.constants"
import { type PolarDiscountFormValues, polarDiscountFormSchema } from "~/src/integrations/polar/polar.discount-form"
import { createPolarDiscountMutation, polarDiscountsQuery } from "~/src/integrations/polar/polar.discounts"
import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { useErrorMessage } from "~/src/hooks/use-error-message"

const EMPTY_DISCOUNT: PolarDiscountFormValues = {
  amount: "",
  amountType: POLAR_DISCOUNT_TYPE.PERCENTAGE,
  code: "",
  duration: POLAR_DISCOUNT_DURATION.ONCE,
  endsOn: "",
  maxRedemptions: "",
  months: "",
  name: "",
}

export const usePolarDiscountForm = (onCreated: () => void) => {
  const t = useTranslations("pages.admin.discounts.form")
  const locale = useLocale()
  const timeZone = useTimeZone() ?? I18N.DEFAULT_TIMEZONE
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const { discounts } = useSuspenseQuery(polarDiscountsQuery).data
  const discountSchema = polarDiscountFormSchema({ locale, takenCodes: discounts.map(({ code }) => code), timeZone })

  const { isPending, mutate } = useMutation({
    ...createPolarDiscountMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async (_, { code }) => {
      await queryClient.invalidateQueries({ queryKey: POLAR_DISCOUNTS_QUERY_KEY })
      toast.success(t("created", { code }))
      onCreated()
    },
  })

  const form = useForm({
    defaultValues: EMPTY_DISCOUNT,
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      mutate(discountSchema.parse(value))
    },

    validators: { onChange: discountSchema },
  })

  return { form, isPending }
}
