import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { Building2, ImageUp, Trash2 } from "lucide-react"
import { FileTrigger } from "react-aria-components"
import { useFormatter, useTranslations } from "use-intl/react"

import { isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import {
  BUSINESS_LOGO_MAX_MEGABYTES,
  BUSINESS_LOGO_MAX_SIDE,
  BUSINESS_LOGO_SOURCE_TYPES,
  businessLogoPath,
} from "~/src/modules/business-profile/business-profile.logo"
import { businessProfileQuery } from "~/src/modules/business-profile/use-cases/get-business-profile"

import { useBusinessLogoForm } from "~/src/hooks/use-business-logo-form"
import { useFileSize } from "~/src/hooks/use-file-size"

import { TEXT_SEPARATOR } from "~/src/presentation/theme/typography"

import { chosenFile } from "~/src/lib/chosen-file"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "~/src/presentation/components/shadcn/alert-dialog"
import { Button } from "~/src/presentation/components/shadcn/button"
import { Field, FieldContent, FieldDescription, FieldTitle } from "~/src/presentation/components/shadcn/field"

import { BusinessFieldError } from "~/src/presentation/components/custom/admin/business-field-error"
import { SETTINGS_CONTROL_CLASS, SETTINGS_ROW_CLASS } from "~/src/presentation/components/custom/settings/settings-section"

const SOURCE_EXTENSIONS = Object.keys(BUSINESS_LOGO_SOURCE_TYPES)
const SOURCE_NAMES = SOURCE_EXTENSIONS.map((extension) => extension.toUpperCase())
const ACCEPTED_TYPES = [...SOURCE_EXTENSIONS.map((extension) => `.${extension}`), ...Object.values(BUSINESS_LOGO_SOURCE_TYPES)]
const LOGO_FILE_ID = "business-logo-file"

export const BusinessLogoCard = (): JSX.Element => {
  const t = useTranslations("pages.admin.settings.logo")
  const format = useFormatter()
  const fileSize = useFileSize()

  const { logo, name } = useSuspenseQuery(businessProfileQuery).data
  const { form, isUploading, remove } = useBusinessLogoForm()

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
                  max: BUSINESS_LOGO_MAX_MEGABYTES,
                  side: String(BUSINESS_LOGO_MAX_SIDE),
                  types: format.list(SOURCE_NAMES, { type: "disjunction" }),
                })}
              </FieldDescription>
            </FieldContent>
            <div className={SETTINGS_CONTROL_CLASS}>
              <div
                className="flex size-28 items-center justify-center self-start overflow-hidden rounded-md border border-border bg-muted/40 p-3 @md/field-group:self-end"
                data-slot="business-logo"
              >
                {logo !== null && (
                  <img
                    alt={t("preview", { name })}
                    className="max-h-full max-w-full object-contain"
                    decoding="async"
                    src={businessLogoPath(logo)}
                  />
                )}
                {logo === null && <Building2 aria-hidden className="size-8 text-muted-foreground" />}
              </div>
              {field.state.value && (
                <span className="min-w-0 truncate font-mono text-spec text-muted-foreground @md/field-group:text-right">
                  {field.state.value.name}
                  {TEXT_SEPARATOR}
                  {fileSize(field.state.value.size)}
                </span>
              )}
              <BusinessFieldError field={field} fieldId={LOGO_FILE_ID} />
              <div className="flex flex-wrap items-center justify-start gap-2 @md/field-group:justify-end">
                <FileTrigger
                  acceptedFileTypes={ACCEPTED_TYPES}
                  onSelect={(files) => {
                    field.handleChange(chosenFile(files))
                    field.handleBlur()
                  }}
                >
                  <Button aria-describedby={`${LOGO_FILE_ID}-error`} aria-invalid={isFieldInvalid(field)} size="sm" variant="outline">
                    <ImageUp aria-hidden className="size-4" />
                    {t("choose")}
                  </Button>
                </FileTrigger>
                {logo !== null && (
                  <AlertDialogTrigger>
                    <Button isPending={remove.isPending} size="sm" variant="outline">
                      <Trash2 aria-hidden className="size-4" />
                      {t("remove")}
                    </Button>
                    <AlertDialog>
                      <AlertDialogHeader>
                        <AlertDialogTitle>{t("removeDialog.title")}</AlertDialogTitle>
                        <AlertDialogDescription>{t("removeDialog.description")}</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>{t("removeDialog.cancel")}</AlertDialogCancel>
                        <AlertDialogAction
                          onPress={() => {
                            remove.mutate()
                          }}
                          variant="destructive"
                        >
                          {t("removeDialog.confirm")}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialog>
                  </AlertDialogTrigger>
                )}
                <Button isPending={isUploading} size="sm" type="submit">
                  {t(logo === null ? "upload" : "replace")}
                </Button>
              </div>
            </div>
          </Field>
        )}
      </form.Field>
    </form>
  )
}
