import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { type StringField, fieldErrorMessage, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { BLOG_TAGS, type BlogTag } from "~/src/data/blog"

import { cn } from "~/src/lib/cn"

import { Checkbox } from "~/src/presentation/components/shadcn/checkbox"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"
import { Textarea } from "~/src/presentation/components/shadcn/textarea"
import { ToggleGroup, ToggleGroupItem } from "~/src/presentation/components/shadcn/toggle-group"

import { ValidationFieldError } from "~/src/presentation/components/custom/validation-field-error"

const VALIDATION_NAMESPACE = "pages.admin.blog.editor.validation"

interface PostTextFieldProps {
  readonly field: StringField
  readonly id: string
  readonly isCode?: boolean
  readonly isMultiline?: boolean
  readonly label: string
  readonly lang?: SupportedLocale | undefined
  readonly source?: string | undefined
}

const SourceText = ({ id, lang, source }: Pick<PostTextFieldProps, "id" | "lang" | "source">): JSX.Element | undefined => {
  const t = useTranslations()

  if (lang === I18N.DEFAULT_LOCALE || source === undefined || source.trim().length === 0) {
    return
  }

  return (
    <FieldDescription className="line-clamp-3" id={`${id}-source`}>
      <span className="font-medium text-foreground/80">
        {t("pages.admin.blog.editor.fields.source", { language: t(`locales.${I18N.DEFAULT_LOCALE}`) })}
      </span>{" "}
      <span lang={I18N.DEFAULT_LOCALE}>{source}</span>
    </FieldDescription>
  )
}

export const PostTextField = ({ field, id, isCode = false, isMultiline = false, label, lang, source }: PostTextFieldProps): JSX.Element => {
  const isInvalid = isFieldInvalid(field)
  const control = {
    "aria-describedby": `${id}-source ${id}-error`,
    "aria-invalid": isInvalid,
    id,
    lang,
    name: field.name,
    onBlur: field.handleBlur,
    value: field.state.value ?? "",
  }

  return (
    <Field data-invalid={isInvalid}>
      <div className="flex items-center justify-between gap-3">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {lang !== undefined && <span className="font-mono text-spec text-muted-foreground">{lang}</span>}
      </div>
      {isMultiline && (
        <Textarea
          {...control}
          onChange={(event) => {
            field.handleChange(event.target.value)
          }}
        />
      )}
      {!isMultiline && (
        <Input
          {...control}
          className={cn({ "font-mono": isCode })}
          onChange={(event) => {
            field.handleChange(event.target.value)
          }}
        />
      )}
      <SourceText id={id} lang={lang} source={source} />
      {isInvalid && (
        <ValidationFieldError id={`${id}-error`} message={fieldErrorMessage(field.state.meta.errors)} namespace={VALIDATION_NAMESPACE} />
      )}
    </Field>
  )
}

interface PostCheckboxFieldProps {
  readonly description: string
  readonly id: string
  readonly isSelected: boolean
  readonly label: string
  readonly onChange: (isSelected: boolean) => void
}

export const PostCheckboxField = ({ description, id, isSelected, label, onChange }: PostCheckboxFieldProps): JSX.Element => (
  <Field orientation="horizontal">
    <Checkbox aria-describedby={`${id}-hint`} aria-labelledby={`${id}-label`} isSelected={isSelected} onChange={onChange} />
    <FieldContent>
      <FieldTitle id={`${id}-label`}>{label}</FieldTitle>
      <FieldDescription id={`${id}-hint`}>{description}</FieldDescription>
    </FieldContent>
  </Field>
)

interface PostTagsFieldProps {
  readonly label: string
  readonly onChange: (tags: BlogTag[]) => void
  readonly value: readonly BlogTag[]
}

export const PostTagsField = ({ label, onChange, value }: PostTagsFieldProps): JSX.Element => {
  const t = useTranslations("pages.blog.tags")

  return (
    <FieldSet>
      <FieldLegend variant="label">{label}</FieldLegend>
      <ToggleGroup
        aria-label={label}
        className="flex-wrap"
        onSelectionChange={(keys) => {
          onChange(BLOG_TAGS.filter((tag) => keys.has(tag)))
        }}
        selectedKeys={value}
        selectionMode="multiple"
        size="sm"
        variant="outline"
      >
        {BLOG_TAGS.map((tag) => (
          <ToggleGroupItem id={tag} key={tag}>
            {t(tag)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </FieldSet>
  )
}
