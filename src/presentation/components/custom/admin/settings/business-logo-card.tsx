import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { ImageUp } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { BUSINESS_PROFILE } from "~/src/modules/business-profile/business-profile.constants"
import { businessProfileQuery } from "~/src/modules/business-profile/use-cases/get-business-profile"

import { useBusinessLogoForm } from "~/src/hooks/admin/use-business-logo-form"
import { useFormat } from "~/src/hooks/intl/use-format"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Field, FieldContent, FieldDescription, FieldTitle } from "~/src/presentation/components/shadcn/field"

import { ChooseFileButton } from "~/src/presentation/components/custom/admin/choose-file-button"
import { ChosenFileName } from "~/src/presentation/components/custom/admin/chosen-file-name"
import { BusinessFieldError } from "~/src/presentation/components/custom/admin/settings/business-field-error"
import { BusinessLogoPreview } from "~/src/presentation/components/custom/admin/settings/business-logo-preview"
import { BusinessLogoRemoveButton } from "~/src/presentation/components/custom/admin/settings/business-logo-remove-button"

import { SETTINGS_CONTROL_CLASS, SETTINGS_ROW_CLASS } from "~/src/presentation/styles/classes/settings"

const SOURCE_EXTENSIONS = Object.keys(BUSINESS_PROFILE.LOGO.SOURCE_TYPES)
const SOURCE_NAMES = SOURCE_EXTENSIONS.map((extension) => extension.toUpperCase())
const ACCEPTED_TYPES = [...SOURCE_EXTENSIONS.map((extension) => `.${extension}`), ...Object.values(BUSINESS_PROFILE.LOGO.SOURCE_TYPES)]
const LOGO_FILE_ID = "business-logo-file"

export const BusinessLogoCard = (): JSX.Element => {
  const t = useTranslations("pages.admin.settings.logo")
  const format = useFormat()

  const { logo } = useSuspenseQuery(businessProfileQuery).data
  const { form, isUploading } = useBusinessLogoForm()

  return (
    <form
      method="post"
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
    >
      <form.Field name="file">
        {(field) => (
          <Field className={SETTINGS_ROW_CLASS} data-invalid={isFieldInvalid(field)} orientation="responsive">
            <FieldContent>
              <FieldTitle>
                <h3>{t("title")}</h3>
              </FieldTitle>
              <FieldDescription>
                {t("description", {
                  max: BUSINESS_PROFILE.LIMITS.logoMaxMegabytes,
                  side: BUSINESS_PROFILE.LOGO.MAX_SIDE,
                  types: format.list(SOURCE_NAMES, I18N.FORMATS.list.disjunction),
                })}
              </FieldDescription>
            </FieldContent>
            <div className={SETTINGS_CONTROL_CLASS}>
              <div
                className="flex size-28 items-center justify-center self-start overflow-hidden rounded-md border border-border bg-muted/40 p-3 @md/field-group:self-end"
                data-slot="business-logo"
              >
                <BusinessLogoPreview />
              </div>
              {field.state.value && <ChosenFileName className="@md/field-group:text-right" file={field.state.value} />}
              <BusinessFieldError field={field} fieldId={LOGO_FILE_ID} />
              <div className="flex flex-wrap items-center justify-start gap-2 @md/field-group:justify-end">
                <ChooseFileButton
                  acceptedFileTypes={ACCEPTED_TYPES}
                  field={field}
                  fieldId={LOGO_FILE_ID}
                  icon={<ImageUp aria-hidden className="size-4" />}
                  label={t("choose")}
                  onChoose={(file) => {
                    field.handleChange(file)
                    field.handleBlur()
                  }}
                />
                {logo && <BusinessLogoRemoveButton />}
                <Button isPending={isUploading} size="sm" type="submit">
                  {logo ? t("replace") : t("upload")}
                </Button>
              </div>
            </div>
          </Field>
        )}
      </form.Field>
    </form>
  )
}
