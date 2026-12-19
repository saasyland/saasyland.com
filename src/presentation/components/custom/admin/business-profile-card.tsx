import { type JSX, useId } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { isFieldInvalid, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { BUSINESS_PROFILE_QUERY_KEYS } from "~/src/modules/business-profile/business-profile.constants"
import type { BusinessProfile } from "~/src/modules/business-profile/business-profile.types"
import { businessProfileZodSchemas } from "~/src/modules/business-profile/business-profile.zod"
import { businessProfileQuery } from "~/src/modules/business-profile/use-cases/get-business-profile"
import { updateBusinessProfileMutation } from "~/src/modules/business-profile/use-cases/update-business-profile"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Field, FieldContent, FieldDescription, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Textarea } from "~/src/presentation/components/shadcn/textarea"

import { BusinessFieldError } from "~/src/presentation/components/custom/admin/business-field-error"
import { BusinessTextField } from "~/src/presentation/components/custom/admin/business-text-field"
import { UnsavedChangesDialog } from "~/src/presentation/components/custom/admin/unsaved-changes-dialog"
import { SETTINGS_CONTROL_CLASS, SETTINGS_ROW_CLASS } from "~/src/presentation/components/custom/settings/settings-section"

export const BusinessProfileCard = (): JSX.Element => {
  const t = useTranslations("pages.admin.settings.business")
  const id = useId()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const { address, name, supportEmail } = useSuspenseQuery(businessProfileQuery).data

  const update = useMutation({
    ...updateBusinessProfileMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: BUSINESS_PROFILE_QUERY_KEYS.ALL })
      toast.success(t("saved"))
    },
  })

  const form = useForm({
    defaultValues: { address, name, supportEmail } satisfies BusinessProfile["updateBusinessProfile"],
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ formApi, value }) => {
      update.mutate(value, {
        onSuccess: (saved) => {
          formApi.reset(saved, { keepDefaultValues: true })
        },
      })
    },

    validators: { onChange: businessProfileZodSchemas.updateBusinessProfile },
  })

  return (
    <form
      className="divide-y divide-border"
      method="post"
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
    >
      <UnsavedChangesDialog form={form} />
      <form.Field name="name">
        {(field) => <BusinessTextField autoComplete="organization" field={field} id={`${id}-name`} label={t("name")} type="text" />}
      </form.Field>
      <form.Field name="supportEmail">
        {(field) => <BusinessTextField autoComplete="email" field={field} id={`${id}-email`} label={t("supportEmail")} type="email" />}
      </form.Field>
      <form.Field name="address">
        {(field) => (
          <Field className={SETTINGS_ROW_CLASS} data-invalid={isFieldInvalid(field)} orientation="responsive">
            <FieldContent>
              <FieldLabel htmlFor={`${id}-address`}>{t("address")}</FieldLabel>
              <FieldDescription id={`${id}-address-hint`}>{t("addressHint")}</FieldDescription>
            </FieldContent>
            <div className={SETTINGS_CONTROL_CLASS}>
              <Textarea
                aria-describedby={`${id}-address-hint ${id}-address-error`}
                aria-invalid={isFieldInvalid(field)}
                autoComplete="street-address"
                id={`${id}-address`}
                name={field.name}
                onBlur={field.handleBlur}
                onChange={(event) => {
                  field.handleChange(event.target.value)
                }}
                value={field.state.value}
              />
              <BusinessFieldError field={field} fieldId={`${id}-address`} />
            </div>
          </Field>
        )}
      </form.Field>
      <div className="flex justify-end px-(--card-spacing) py-4">
        <Button isPending={update.isPending} size="sm" type="submit">
          {t("save")}
        </Button>
      </div>
    </form>
  )
}
