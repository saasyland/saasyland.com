import { type JSX, useId, useMemo } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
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

import { Button } from "~/src/presentation/components/shadcn/button"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "~/src/presentation/components/shadcn/combobox"
import { Field, FieldContent, FieldDescription, FieldLabel, FieldTitle } from "~/src/presentation/components/shadcn/field"

import { SETTINGS_CONTROL_CLASS, SETTINGS_ROW_CLASS } from "~/src/presentation/components/custom/settings/settings-section"

const preferencesSchema = userZodSchemas.updatePreferences

const resolveTimezone = (timeZone?: string): string => new Intl.DateTimeFormat(I18N.DEFAULT_LOCALE, { timeZone }).resolvedOptions().timeZone

export const PreferencesCard = (): JSX.Element => {
  const t = useTranslations()
  const descriptionId = useId()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const timezone = useSuspenseQuery(getCurrentSessionQuery).data?.user.timezone ?? I18N.DEFAULT_TIMEZONE
  const timezoneOptions = useMemo(() => TIMEZONE_CODES.map((code) => ({ id: code, name: t(`timezones.${code}`) })), [t])

  const updatePreferences = useMutation({
    ...updatePreferencesMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEYS.CURRENT })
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
              <Combobox
                allowsEmptyCollection
                className="flex flex-col"
                defaultInputValue={t(`timezones.${field.state.value}`)}
                menuTrigger="focus"
                onBlur={field.handleBlur}
                onChange={(key) => {
                  const selected = preferencesSchema.shape.timezone.safeParse(key)
                  if (selected.success) {
                    field.handleChange(selected.data)
                  }
                }}
                value={field.state.value}
              >
                <FieldLabel className="sr-only">{t("components.custom.preferences-card.timezone.label")}</FieldLabel>
                <ComboboxInput
                  aria-describedby={descriptionId}
                  placeholder={t("components.custom.preferences-card.timezone.placeholder")}
                />
                <ComboboxContent>
                  <ComboboxList
                    items={timezoneOptions}
                    renderEmptyState={() => <ComboboxEmpty>{t("components.custom.preferences-card.timezone.empty")}</ComboboxEmpty>}
                  >
                    {(option) => <ComboboxItem id={option.id}>{option.name}</ComboboxItem>}
                  </ComboboxList>
                </ComboboxContent>
              </Combobox>
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  onPress={() => {
                    const detected = resolveTimezone()

                    const supported = TIMEZONE_CODES.find((code) => resolveTimezone(code) === detected)
                    if (supported === undefined) {
                      toast.error(t("components.custom.preferences-card.timezone.unsupported", { timezone: detected }))

                      return
                    }

                    field.handleChange(supported)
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
