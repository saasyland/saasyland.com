import { use } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { OverlayTriggerStateContext } from "react-aria-components"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import { createPolarDiscountMutation, polarDiscountsQuery } from "~/src/integrations/polar/polar.discounts"
import { discountTerms, newDiscount } from "~/src/integrations/polar/polar.form"
import { polarZodSchemas } from "~/src/integrations/polar/polar.zod"
import { fieldErrorsOf, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"
import { useTimeZoneName } from "~/src/hooks/intl/use-time-zone-name"

export const usePolarDiscountForm = () => {
  const t = useTranslations("pages.admin.discounts.form")
  const locale = getCurrentLocale()
  const timeZone = useTimeZoneName()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const dialog = use(OverlayTriggerStateContext)

  const { discounts } = useSuspenseQuery(polarDiscountsQuery).data
  const discountSchema = polarZodSchemas.newDiscount(discounts.map(({ code }) => code))

  const { isPending, mutate } = useMutation({
    ...createPolarDiscountMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async (_, { code }) => {
      await queryClient.invalidateQueries({ queryKey: POLAR.DISCOUNT.QUERY_KEY })
      toast.success(t("created", { code: code.trim() }))
      dialog?.close()
    },
  })

  const form = useForm({
    defaultValues: newDiscount(),
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      mutate(discountTerms({ discountForm: value, locale, timeZone }))
    },

    validators: {
      onChange: ({ value }) => fieldErrorsOf(discountSchema.safeParse(discountTerms({ discountForm: value, locale, timeZone }))),
    },
  })

  return { form, isPending }
}
