import { type JSX, useId } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { LocateFixed } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { SESSION_QUERY_KEYS } from "~/src/modules/session/session.constants"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { updatePreferencesMutation } from "~/src/modules/user/use-cases/update-preferences"
import { TIMEZONE_CODES } from "~/src/modules/user/user.constants"
import { userZodSchemas } from "~/src/modules/user/user.zod"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { resolveTimezone } from "~/src/lib/time/timezone"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Field, FieldContent, FieldDescription, FieldTitle } from "~/src/presentation/components/shadcn/field"

import { TimezoneCombobox } from "~/src/presentation/components/custom/settings/timezone-combobox"

import { SETTINGS_CONTROL_CLASS, SETTINGS_ROW_CLASS } from "~/src/presentation/styles/classes/settings"

const preferencesSchema = userZodSchemas.updatePreferences

export const PreferencesCard = (): JSX.Element => {
  const t = useTranslations()
  const descriptionId = useId()
  const queryClient = useQueryClient()
  const router = useRouter()
  const errorMessage = useErrorMessage()
  const timezone = useSuspenseQuery(getCurrentSessionQuery).data?.user.timezone ?? I18N.DEFAULT_TIMEZONE

  const updatePreferences = useMutation({
    ...updatePreferencesMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEYS.CURRENT })
      await router.invalidate()
      toast.success(t("components.custom.preferences-card.saved"))
    },
  })

  const form = useForm({
    defaultValues: { timezone },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      updatePreferences.mutate(value)
    },

    validators: { onChange: preferencesSchema },
  })

  return (
    <form
      method="post"
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
    >
      <Field className={SETTINGS_ROW_CLASS} orientation="responsive">
        <FieldContent>
          <FieldTitle>
            <h3>{t("components.custom.preferences-card.timezone.label")}</h3>
          </FieldTitle>
          <FieldDescription id={descriptionId}>{t("components.custom.preferences-card.timezone.description")}</FieldDescription>
        </FieldContent>
        <form.Field name="timezone">
          {(field) => (
            <div className={SETTINGS_CONTROL_CLASS}>
              <TimezoneCombobox aria-describedby={descriptionId} field={field} />
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  onPress={() => {
                    const browserTimezone = resolveTimezone()

                    const code = TIMEZONE_CODES.find((candidate) => resolveTimezone(candidate) === browserTimezone)
                    if (code) {
                      field.handleChange(code)

                      return
                    }

                    toast.error(t("components.custom.preferences-card.timezone.unsupported", { timezone: browserTimezone }))
                  }}
                  size="sm"
                  variant="outline"
                >
                  <LocateFixed aria-hidden />
                  {t("components.custom.preferences-card.timezone.detect")}
                </Button>
                <Button isPending={updatePreferences.isPending} size="sm" type="submit">
                  {t("components.custom.preferences-card.save")}
                </Button>
              </div>
            </div>
          )}
        </form.Field>
      </Field>
    </form>
  )
}
